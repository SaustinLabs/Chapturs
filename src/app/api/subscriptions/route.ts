import { workStatistics } from '@/lib/workStats'
import { penNameOf } from '@/lib/penName'
export const runtime = 'nodejs'

import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'
import DatabaseService from '@/lib/database/PrismaService'
import { prisma } from '@/lib/database/PrismaService'
import { 
  createErrorResponse, 
  createSuccessResponse, 
  generateRequestId,
  requireAuth,
  validateRequest,
  checkRateLimit,
  addCorsHeaders,
  ApiError,
  ApiErrorType
} from '@/lib/api/errorHandling'
import { toggleSubscriptionSchema, updateSubscriptionPreferencesSchema } from '@/lib/api/schemas'
import { notifyNewSubscriber } from '@/lib/email'
import { createNotification } from '@/lib/notifications'

// use shared prisma instance from PrismaService

async function resolveAuthor(authorId: string) {
  const byId = await prisma.author.findUnique({
    where: { id: authorId },
    include: { user: true },
  })
  if (byId) return byId
  return prisma.author.findFirst({
    where: { userId: authorId },
    include: { user: true },
  })
}

export async function POST(request: NextRequest) {
  const requestId = generateRequestId()
  
  try {
    // Rate limiting
    const clientId = request.headers.get('x-forwarded-for') || 'anonymous'
    checkRateLimit(`subscription_${clientId}`, 20, 60000) // 20 per minute

    // Authentication
    const session = await auth()
    requireAuth(session)

    // Validation
    const validatedData = await validateRequest(request, toggleSubscriptionSchema)
    const { authorId } = validatedData

    // Check if author exists — callers sometimes pass the User id instead of
    // the Author profile id, so resolve either.
    const author = await resolveAuthor(authorId)
    
    if (!author) {
      throw new ApiError(
        'Author not found',
        404,
        ApiErrorType.NOT_FOUND_ERROR,
        { authorId }
      )
    }
    const resolvedAuthorId = author.id

    // Prevent self-subscription
    if (author.userId === session.user.id) {
      throw new ApiError(
        'Cannot subscribe to yourself',
        400,
        ApiErrorType.VALIDATION_ERROR
      )
    }

    // Toggle subscription
    const isSubscribed = await DatabaseService.toggleSubscription(resolvedAuthorId, session.user.id)
    
    // Fire-and-forget: notify author of new subscriber
    if (isSubscribed) {
      ;(async () => {
        try {
          const subscriber = await prisma.user.findUnique({
            where: { id: session.user.id },
            select: { displayName: true, username: true }
          })
          if (!subscriber) return
          const subscriberName = subscriber.displayName ?? subscriber.username ?? 'A reader'

          // In-app notification to author
          await createNotification({
            userId: author.userId,
            type: 'new_subscriber',
            title: 'New subscriber',
            message: `${subscriberName} subscribed to your works`,
            url: '/creator/dashboard',
          })

          // Email notification
          if (author.user.email) {
            await notifyNewSubscriber({
              authorEmail: author.user.email,
              authorName: penNameOf(author, author.user.username),
              subscriberName,
            })
          }
        } catch {}
      })()
    }

    const response = createSuccessResponse({
      subscribed: isSubscribed,
      authorId,
      authorName: penNameOf(author, author.user.username)
    }, isSubscribed ? 'Subscribed successfully' : 'Unsubscribed successfully', requestId)
    
    return addCorsHeaders(response)

  } catch (error) {
    return createErrorResponse(error, requestId)
  }
}

export async function GET(request: NextRequest) {
  const requestId = generateRequestId()
  
  try {
    // Rate limiting
    const clientId = request.headers.get('x-forwarded-for') || 'anonymous'
    checkRateLimit(`subscription_check_${clientId}`, 100, 60000) // 100 per minute for GET

    // Authentication
    const session = await auth()
    requireAuth(session)

    // Validation
    const { searchParams } = new URL(request.url)
    const authorId = searchParams.get('authorId')
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10))
    const limit = Math.min(50, Math.max(1, parseInt(searchParams.get('limit') || '12', 10)))
    const query = (searchParams.get('q') || '').trim().toLowerCase()
    const sort = searchParams.get('sort') || 'updated'

    if (!authorId) {
      const subscriptions = await prisma.subscription.findMany({
        where: { userId: session.user.id },
        orderBy: { subscribedAt: 'desc' },
        include: {
          author: {
            include: {
              user: {
                select: {
                  id: true,
                  username: true,
                  displayName: true,
                  avatar: true,
                }
              },
              works: {
                where: {
                  NOT: { status: 'draft' }
                },
                orderBy: { updatedAt: 'desc' },
                include: {
                  sections: {
                    where: { status: 'published' },
                    orderBy: { chapterNumber: 'asc' },
                    select: {
                      id: true,
                      title: true,
                      chapterNumber: true,
                      publishedAt: true,
                      wordCount: true,
                    }
                  }
                }
              }
            }
          }
        }
      })

      const items = subscriptions.flatMap((subscription) => {
        return subscription.author.works.map((work) => {
          let genres: string[] = []
          let tags: string[] = []
          let statistics: Record<string, any> = {}

          try {
            genres = JSON.parse(work.genres || '[]')
          } catch {
            genres = []
          }

          try {
            tags = JSON.parse(work.tags || '[]')
          } catch {
            tags = []
          }

          try {
            statistics = JSON.parse(work.statistics || '{}')
          } catch {
            statistics = {}
          }

          const chapterCount = work.sections.length
          const firstSectionId = work.sections[0]?.id || null

          return {
            id: `${subscription.id}:${work.id}`,
            subscriptionId: subscription.id,
            subscribedAt: subscription.subscribedAt,
            notificationsEnabled: subscription.notificationsEnabled,
            author: {
              id: subscription.author.id,
              username: subscription.author.user.username,
              displayName: penNameOf(subscription.author, subscription.author.user.username),
              avatar: subscription.author.user.avatar,
            },
            story: {
              id: work.id,
              title: work.title,
              description: work.description,
              coverImage: work.coverImage,
              status: work.status,
              updatedAt: work.updatedAt,
              genres,
              tags,
              chapterCount,
              firstSectionId,
              statistics: {
                views: work.viewCount || statistics.views || 0,
                subscribers: statistics.subscribers || 0,
                averageRating: statistics.averageRating || 0,
                ratingCount: statistics.ratingCount || 0,
              }
            }
          }
        })
      })

      const filteredItems = query
        ? items.filter((item) => {
            const title = item.story.title.toLowerCase()
            const description = item.story.description.toLowerCase()
            const authorName = (item.author.displayName || item.author.username || '').toLowerCase()
            const genreText = item.story.genres.join(' ').toLowerCase()

            return (
              title.includes(query) ||
              description.includes(query) ||
              authorName.includes(query) ||
              genreText.includes(query)
            )
          })
        : items

      const sortedItems = [...filteredItems].sort((a, b) => {
        if (sort === 'subscribed') {
          return new Date(b.subscribedAt).getTime() - new Date(a.subscribedAt).getTime()
        }
        if (sort === 'alphabetical') {
          return a.story.title.localeCompare(b.story.title)
        }
        return new Date(b.story.updatedAt).getTime() - new Date(a.story.updatedAt).getTime()
      })

      const total = sortedItems.length
      const totalPages = Math.max(1, Math.ceil(total / limit))
      const safePage = Math.min(page, totalPages)
      const start = (safePage - 1) * limit
      const pageItems = sortedItems.slice(start, start + limit)

      const response = createSuccessResponse({
        items: pageItems,
        total,
        page: safePage,
        limit,
        totalPages,
        hasNextPage: safePage < totalPages,
        hasPrevPage: safePage > 1,
      }, undefined, requestId)

      return addCorsHeaders(response)
    }

    // Check if author exists (accept Author profile id or User id)
    const author = await resolveAuthor(authorId)

    if (!author) {
      throw new ApiError(
        'Author not found',
        404,
        ApiErrorType.NOT_FOUND_ERROR,
        { authorId }
      )
    }

    // Check subscription status
    const isSubscribed = await DatabaseService.checkUserSubscription(session.user.id, author.id)
    
    const response = createSuccessResponse({
      subscribed: isSubscribed,
      authorId,
      authorName: penNameOf(author, author.user.username)
    }, undefined, requestId)
    
    return addCorsHeaders(response)

  } catch (error) {
    return createErrorResponse(error, requestId)
  }
}

export async function PATCH(request: NextRequest) {
  const requestId = generateRequestId()

  try {
    const clientId = request.headers.get('x-forwarded-for') || 'anonymous'
    checkRateLimit(`subscription_update_${clientId}`, 40, 60000)

    const session = await auth()
    requireAuth(session)

    const validatedData = await validateRequest(request, updateSubscriptionPreferencesSchema)
    const { authorId, notificationsEnabled } = validatedData

    const updated = await prisma.subscription.updateMany({
      where: {
        userId: session.user.id,
        authorId,
      },
      data: {
        notificationsEnabled,
      }
    })

    if (updated.count === 0) {
      throw new ApiError(
        'Subscription not found',
        404,
        ApiErrorType.NOT_FOUND_ERROR,
        { authorId }
      )
    }

    const response = createSuccessResponse({
      authorId,
      notificationsEnabled,
    }, 'Subscription preferences updated', requestId)

    return addCorsHeaders(response)
  } catch (error) {
    return createErrorResponse(error, requestId)
  }
}
