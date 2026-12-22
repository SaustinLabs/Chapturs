export const runtime = 'nodejs'

import { NextRequest } from 'next/server'
import { prisma } from '@/lib/database/PrismaService'
import { auth } from '@/auth'
import {
  createErrorResponse,
  createSuccessResponse,
  generateRequestId,
  ApiError,
} from '@/lib/api/errorHandling'
import { awardPoints, POINTS_EVENT_TYPE } from '@/lib/achievements/points'
import { evaluateView } from '@/lib/analytics/viewGuard'

/**
 * POST /api/works/[id]/view
 * Counts a view only when the request looks like a real read:
 *   - not a bot/script user agent
 *   - the reader reports >= 2s dwell on the chapter (body.readMs)
 *   - within the per-IP burst, per-viewer-per-work 30-min unique window and
 *     per-IP daily caps (see src/lib/analytics/viewGuard.ts)
 * Returns 200 with { incremented: false } when a view is ignored — never an
 * error, so bots can't probe which signal caught them.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const requestId = generateRequestId()
  const { id: workId } = await params

  try {
    const session = await auth()
    const userId = session?.user?.id ?? null

    // 1. Parse body for optional sectionId + dwell proof
    let sectionId: string | undefined
    let readMs: number | null = null
    try {
      const body = await request.json()
      sectionId = typeof body?.sectionId === 'string' ? body.sectionId : undefined
      readMs = typeof body?.readMs === 'number' ? body.readMs : null
    } catch {
      // Optional body
    }

    // 2. Integrity checks (bot UA, dwell, burst, unique window, IP cap)
    const guard = await evaluateView({ req: request, workId, userId, readMs })
    if (!guard.counted) {
      return createSuccessResponse({ incremented: false }, 'View ignored', requestId)
    }

    // 3. Atomic increments — work first, section only if it belongs to the work
    await prisma.work.update({
      where: { id: workId },
      data: { viewCount: { increment: 1 } },
    })

    if (sectionId) {
      await prisma.section.updateMany({
        where: { id: sectionId, workId },
        data: { viewCount: { increment: 1 } },
      })
    }

    if (userId) {
      awardPoints(userId, POINTS_EVENT_TYPE.FIRST_READ, 5, workId).catch(() => {})
    }

    return createSuccessResponse({ incremented: true }, 'View counted', requestId)
  } catch (error) {
    if (error instanceof ApiError) {
      console.error('[View Counter Error]:', error.message)
    } else {
      console.error('[View Counter Error]:', error)
    }
    return createErrorResponse(error, requestId)
  }
}
