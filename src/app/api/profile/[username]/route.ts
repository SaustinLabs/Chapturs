import { workStatistics } from '@/lib/workStats'
export const runtime = 'nodejs'

import { NextResponse } from 'next/server'
import { prisma } from '@/lib/database/PrismaService'

interface RouteParams {
  params: Promise<{
    username: string
  }>
}

function parseStringArray(input: string | null | undefined): string[] {
  if (!input) return []
  try {
    const parsed = JSON.parse(input)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

// GET /api/profile/[username] - Get public profile data
export async function GET(request: Request, props: RouteParams) {
  const params = await props.params
  try {
    const { username } = params

    // Fetch user by username
    const user = await prisma.user.findUnique({
      where: { username },
      select: {
        id: true,
        username: true,
        displayName: true,
        avatar: true,
        verified: true,
        bio: true,
        createdAt: true,
        isPremium: true,
        featuredCommentCount: true,
      }
    })

    if (!user) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      )
    }

    // Fetch author profile (profile fields + blocks live on authors/profile_blocks since the
    // creator_profiles merge, 2026-12)
    const author = await prisma.author.findUnique({
      where: { userId: user.id },
      select: {
        id: true,
        displayName: true,
        verified: true,
        profileConfigured: true,
        bio: true,
        profileImage: true,
        coverImage: true,
        featuredType: true,
        featuredWorkId: true,
        accentColor: true,
        fontStyle: true,
        backgroundStyle: true,
        isPublished: true,
        profileBlocks: {
          where: { isVisible: true },
          orderBy: { order: 'asc' },
          select: {
            id: true,
            type: true,
            data: true,
            gridX: true,
            gridY: true,
            width: true,
            height: true,
            title: true,
            order: true,
          },
        },
        _count: {
          select: {
            works: true,
            subscriptions: true,
          }
        }
      }
    })

    // Fetch user's published works
    const works = author ? await prisma.work.findMany({
      where: {
        authorId: author.id,
        status: { in: ['published', 'ongoing', 'completed', 'hiatus'] }
      },
      select: {
        id: true,
        title: true,
        description: true,
        coverImage: true,
        formatType: true,
        status: true,
        genres: true,
        tags: true,
        viewCount: true,
        statistics: true,
        createdAt: true,
        _count: {
          select: {
            likes: true,
            bookmarks: true,
            sections: true,
          }
        }
      },
      orderBy: { updatedAt: 'desc' },
      take: 10,
    }) : []

    return NextResponse.json({
      user: {
        id: user.id,
        username: user.username,
        displayName: author?.displayName?.trim() || user.displayName,
        avatar: user.avatar,
        verified: user.verified,
        bio: user.bio,
        createdAt: user.createdAt,
        isPremium: user.isPremium,
        featuredCommentCount: user.featuredCommentCount,
      },
      author: author ? {
        id: author.id,
        verified: author.verified,
        workCount: author._count.works,
        subscriberCount: author._count.subscriptions,
      } : null,
      works: works.map(w => ({
        ...w,
        genres: parseStringArray(w.genres),
        tags: parseStringArray(w.tags),
        statistics: workStatistics(w.statistics, (w as any).viewCount, {
          likes: w._count.likes,
          bookmarks: w._count.bookmarks,
          sections: w._count.sections,
        }),
      })),
      // Only expose a profile once the author has configured one (old semantics: creatorProfile row existed)
      profile: author?.profileConfigured
        ? {
            bio: author.bio,
            profileImage: author.profileImage,
            coverImage: author.coverImage,
            featuredType: author.featuredType,
            featuredWorkId: author.featuredWorkId,
            accentColor: author.accentColor,
            fontStyle: author.fontStyle,
            backgroundStyle: author.backgroundStyle,
            isPublished: author.isPublished,
            blocks: author.profileBlocks.map(b => ({
              ...b,
              data: (() => { try { return JSON.parse(b.data) } catch { return {} } })(),
            })),
          }
        : null,
    })
  } catch (error) {
    console.error('Error fetching profile:', error)
    return NextResponse.json(
      { error: 'Failed to fetch profile' },
      { status: 500 }
    )
  }
}
