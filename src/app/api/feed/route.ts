import { workStatistics } from '@/lib/workStats'
import { penNameOf } from '@/lib/penName'
export const runtime = 'nodejs'

import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'
import { prisma } from '@/lib/database/PrismaService'
import { 
  createErrorResponse, 
  createSuccessResponse, 
  generateRequestId,
  checkRateLimitAsync,
  addCorsHeaders,
  ApiError,
  ApiErrorType
} from '@/lib/api/errorHandling'
import { z } from 'zod'
import IntelligentRecommendationEngine from '@/lib/recommendations/IntelligentRecommendationEngine'
import { getRedis } from '@/lib/redis'
import { EXCLUDE_CLASSICS_WHERE, isClassicsItem } from '@/lib/classics'

// use shared prisma instance from PrismaService

// Feed query validation
const feedQuerySchema = z.object({
  hubMode: z.enum(['reader', 'creator']).default('reader'),
  userId: z.string().optional(),
  filter: z.enum(['all', 'following']).default('all'),
  limit: z.number().min(1).max(50).default(20),
  offset: z.number().min(0).default(0)
})

export async function GET(request: NextRequest) {
  const requestId = generateRequestId()
  
  try {
    // Rate limiting — use a broad shared limit since x-forwarded-for may not be
    // set by the reverse proxy, causing all traffic to share one 'anonymous' bucket.
    // Per-IP limiting is enforced by Nginx upstream.
    const clientId = request.headers.get('x-forwarded-for')?.split(',')[0].trim() || null
    if (clientId) {
      await checkRateLimitAsync(`feed_${clientId}`, 120, 60000) // 120/min per real IP
    }

    // Parse and validate query parameters
    const { searchParams } = new URL(request.url)
    const queryParams = {
      hubMode: searchParams.get('hubMode') || 'reader',
      userId: searchParams.get('userId') || undefined,
      filter: searchParams.get('filter') || 'all',
      limit: parseInt(searchParams.get('limit') || '20', 10),
      offset: parseInt(searchParams.get('offset') || '0', 10)
    }

    const { hubMode, userId, filter, limit, offset } = feedQuerySchema.parse(queryParams)

    // Optional authentication - feed works without login but can be personalized
    let session = null
    try {
      session = await auth()
    } catch (error) {
      // Ignore auth errors for public feed
    }

    // Read community_genres cookie for cold-start personalization
    // Set by /api/join/[slug] when a user arrives via a community referral link
    const communityGenresCookie = request.cookies.get('community_genres')?.value
    const communityGenres: string[] = communityGenresCookie
      ? communityGenresCookie.split(',').map(g => g.trim()).filter(Boolean)
      : []

    let feedItems

    // Following feed: only show works from subscribed authors
    if (filter === 'following') {
      if (!session?.user?.id) {
        return NextResponse.json(
          { data: { items: [], pagination: { offset, limit, total: 0, hasMore: false }, isAuthenticated: false } },
          { status: 200 }
        )
      }
      feedItems = await getFollowingFeed(session.user.id, limit, offset)
    } else if (session?.user?.id) {
      // Authenticated user - use intelligent recommendations
      try {
        feedItems = await IntelligentRecommendationEngine.generatePersonalizedFeed(
          session.user.id,
          limit,
          {
            diversityWeight: 0.3,
            freshnessWeight: 0.2,
            qualityThreshold: 0.1
          }
        )
      } catch (error) {
        console.error('Failed to generate personalized feed, falling back to generic:', error)
        feedItems = await getFallbackFeed(limit, offset, session?.user?.id)
      }
    } else {
      // Guest user - show popular/trending content, boosted by community genre cookie if present
      feedItems = await getFallbackFeed(limit, offset, undefined, communityGenres.length > 0 ? communityGenres : undefined)
    }

    // Classics demotion: the public-domain archive never leads the discovery
    // feed — originals first everywhere. (Following feed is explicit, keep it.)
    if (filter !== 'following' && Array.isArray(feedItems)) {
      feedItems = feedItems.filter((item: any) => !isClassicsItem(item))
    }

    // If we didn't get enough items, supplement with generic content
    if (feedItems.length < limit) {
      try {
        const supplemental = await getFallbackFeed(limit - feedItems.length, offset + feedItems.length, session?.user?.id)
        feedItems.push(...supplemental)
      } catch (suppErr) {
        console.error('Supplemental feed fetch failed (non-fatal):', suppErr)
      }
    }

    // Batch-annotate bookmark/like/subscription status so FeedCard doesn't need per-card API calls
    if (session?.user?.id && feedItems.length > 0) {
      try {
        const workIds = feedItems.map((item: any) => item.work?.id).filter(Boolean)
        const authorIds = [...new Set(feedItems.map((item: any) => item.work?.author?.id).filter(Boolean))]
        const [bookmarks, likes, subscriptions] = await Promise.all([
          prisma.bookmark.findMany({ where: { userId: session.user.id, workId: { in: workIds } }, select: { workId: true } }),
          prisma.like.findMany({ where: { userId: session.user.id, workId: { in: workIds } }, select: { workId: true } }),
          prisma.subscription.findMany({ where: { userId: session.user.id, authorId: { in: authorIds } }, select: { authorId: true } }),
        ])
        const bookmarkedIds = new Set(bookmarks.map((b: any) => b.workId))
        const likedIds = new Set(likes.map((l: any) => l.workId))
        const subscribedAuthorIds = new Set(subscriptions.map((s: any) => s.authorId))
        feedItems = feedItems.map((item: any) => ({
          ...item,
          bookmark: bookmarkedIds.has(item.work?.id),
          liked: likedIds.has(item.work?.id),
          subscribed: subscribedAuthorIds.has(item.work?.author?.id),
        }))
      } catch (e) {
        // non-critical — FeedCard falls back to individual checks
      }
    }

    const response = createSuccessResponse({
      items: feedItems,
      pagination: {
        offset,
        limit, 
        total: feedItems.length,
        hasMore: feedItems.length === limit
      },
      hubMode,
      filter,
      userId,
      isAuthenticated: !!session?.user
    }, `Found ${feedItems.length} items`, requestId)

    // Cache anonymous feed briefly at the edge; never cache personalised feeds
    if (!session?.user?.id) {
      response.headers.set('Cache-Control', 'public, s-maxage=15, stale-while-revalidate=30')
    } else {
      response.headers.set('Cache-Control', 'private, no-store')
    }

    return addCorsHeaders(response)

  } catch (error) {
    return createErrorResponse(error, requestId)
  }
}

// Fallback feed for guest users or when personalization fails.
// Results are cached in Redis for 30 seconds to avoid hammering the DB
// on every anonymous page load.
const FALLBACK_FEED_TTL = 30 // seconds

async function getFallbackFeed(limit: number, offset: number, userId?: string, preferredGenres?: string[]) {
  // For anonymous requests (no userId, no genre preference) serve from Redis cache when available.
  // Community-genre-boosted and personalised results are never cached.
  if (!userId && (!preferredGenres || preferredGenres.length === 0)) {
    const redis = getRedis()
    const cacheKey = `feed:fallback:v2:${limit}:${offset}`
    if (redis) {
      try {
        const cached = await redis.get<any[]>(cacheKey)
        if (cached) return cached
      } catch { /* cache miss — continue to DB */ }
    }

    // Build from DB, then cache
    const result = await buildFallbackFeed(limit, offset, undefined)
    if (redis) {
      try { await redis.set(cacheKey, result, { ex: FALLBACK_FEED_TTL }) } catch { /* non-fatal */ }
    }
    return result
  }

  return buildFallbackFeed(limit, offset, userId, preferredGenres)
}

async function buildFallbackFeed(limit: number, offset: number, userId: string | undefined, preferredGenres?: string[]) {
  let subscribedAuthorIds: string[] = []
  if (userId) {
    try {
      const subs = await prisma.subscription.findMany({
        where: { userId },
        select: { authorId: true }
      })
      subscribedAuthorIds = subs.map(s => s.authorId)
    } catch (e) {
      // ignore — personalisation is best-effort
    }
  }

  let works: any[] = []
  try {
    works = await prisma.work.findMany({
      where: {
        status: { in: ['published', 'ongoing', 'completed', 'hiatus'] },
        ...EXCLUDE_CLASSICS_WHERE,
      },
      include: {
        author: {
          include: { user: true }
        },
        _count: {
          select: {
            bookmarks: true,
            likes: true,
            sections: true
          }
        }
      },
      orderBy: [
        { updatedAt: 'desc' },
        { createdAt: 'desc' }
      ],
      skip: offset,
      take: limit
    })
  } catch (err) {
    console.error('[getFallbackFeed] prisma.work.findMany failed:', err)
    return []
  }

  const safeJsonParse = (str: string | null | undefined, fallback: any) => {
    try { return str ? JSON.parse(str) : fallback } catch { return fallback }
  }

  const items = works
    .filter((work: any) => work.author && work.author.user)
    .map((work: any) => ({
      id: `${work.id}-feed`,
      work: {
        id: work.id,
        title: work.title,
        description: work.description,
        formatType: work.formatType,
        coverImage: work.coverImage,
        status: work.status,
        maturityRating: work.maturityRating,
        genres: safeJsonParse(work.genres, []),
        tags: safeJsonParse(work.tags, []),
        author: {
          id: work.author.id,
          username: work.author.user.username,
          displayName: penNameOf(work.author, work.author.user.username),
          avatar: work.author.user.avatar,
          verified: work.author.verified
        },
        statistics: workStatistics(work.statistics, work.viewCount, {
          bookmarks: work._count.bookmarks,
          likes: work._count.likes,
          sections: work._count.sections,
          subscribers: 0,
          comments: 0,
          averageRating: 0,
          ratingCount: 0
        }),
        createdAt: work.createdAt,
        updatedAt: work.updatedAt
      },
      feedType: subscribedAuthorIds.includes(work.authorId) ? 'subscribed' as const
        : (work._count.likes + work._count.bookmarks) > 3 ? 'algorithmic' as const
        : 'discovery' as const,
      reason: subscribedAuthorIds.includes(work.authorId) ? 'From an author you follow'
        : (work._count.likes + work._count.bookmarks) > 3 ? 'Trending with readers'
        : 'Popular content',
      score: (work._count.likes * 2 + work._count.bookmarks + work._count.sections) / 10 + Math.random() * 0.1,
      readingStatus: 'unread' as const,
      addedToFeedAt: new Date(),
      bookmark: false,
      liked: false
    }))

  // If the caller supplied preferred genres (e.g. from a community referral link cookie),
  // float matching works to the top without changing the relative order of non-matches.
  if (preferredGenres && preferredGenres.length > 0) {
    const prefSet = new Set(preferredGenres.map(g => g.toLowerCase()))
    items.sort((a, b) => {
      const aMatch = a.work.genres.some((g: string) => prefSet.has(g.toLowerCase()))
      const bMatch = b.work.genres.some((g: string) => prefSet.has(g.toLowerCase()))
      if (aMatch && !bMatch) return -1
      if (!aMatch && bMatch) return 1
      return 0
    })
  }

  return items
}


// Following feed — shows the latest chapters from authors the user subscribes to
async function getFollowingFeed(userId: string, limit: number, offset: number) {
  const subs = await prisma.subscription.findMany({
    where: { userId },
    select: { authorId: true },
  })
  if (subs.length === 0) return []

  const authorIds = subs.map((s: any) => s.authorId)

  const works = await prisma.work.findMany({
    where: {
      authorId: { in: authorIds },
      status: { in: ['published', 'ongoing', 'completed', 'hiatus'] },
    },
    include: {
      author: { include: { user: true } },
      _count: { select: { bookmarks: true, likes: true, sections: true } },
    },
    orderBy: { updatedAt: 'desc' },
    skip: offset,
    take: limit,
  })

  const safeJsonParse = (str: string | null | undefined, fallback: any) => {
    try { return str ? JSON.parse(str) : fallback } catch { return fallback }
  }

  return works
    .filter((work: any) => work.author && work.author.user)
    .map((work: any) => ({
      id: `${work.id}-following`,
      work: {
        id: work.id,
        title: work.title,
        description: work.description,
        formatType: work.formatType,
        coverImage: work.coverImage,
        status: work.status,
        maturityRating: work.maturityRating,
        genres: safeJsonParse(work.genres, []),
        tags: safeJsonParse(work.tags, []),
        author: {
          id: work.author.id,
          username: work.author.user.username,
          displayName: penNameOf(work.author, work.author.user.username),
          avatar: work.author.user.avatar,
          verified: work.author.verified,
        },
        statistics: workStatistics(work.statistics, work.viewCount, {
          bookmarks: work._count.bookmarks,
          likes: work._count.likes,
          sections: work._count.sections,
        }),
        createdAt: work.createdAt,
        updatedAt: work.updatedAt,
      },
      feedType: 'subscribed' as const,
      reason: 'From an author you follow',
      score: 1,
      readingStatus: 'unread' as const,
      addedToFeedAt: new Date(),
      bookmark: false,
      liked: false,
    }))
}

// Handle preflight requests
export async function OPTIONS() {
  return new Response(null, {
    status: 200,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    }
  })
}
