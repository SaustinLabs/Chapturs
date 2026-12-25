export const runtime = 'nodejs'

import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'
import { denyUnlessVerifiedAdmin } from '@/lib/admin/guard'
import { awardContestPrizes } from '@/lib/revenue/contestAward'

/**
 * POST /api/admin/contests/[id]/award
 * Body: { placements: [{ entryId: string, placement: number, score?: number }] }
 * Admin-only gate; the awarding logic (validation, ad-revenue pooling, prize
 * computation, wallet credits, notifications, idempotency) lives in
 * src/lib/revenue/contestAward.ts so it is covered by integration tests.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth()
    const __adminDenied = await denyUnlessVerifiedAdmin()
    if (__adminDenied) return __adminDenied
    if (!session?.user || (session.user as any).role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id: contestId } = await params
    const body = await request.json().catch(() => ({}))
    const outcome = await awardContestPrizes(contestId, Array.isArray(body?.placements) ? body.placements : [])
    if (!outcome.ok) {
      return NextResponse.json({ error: outcome.error }, { status: outcome.status })
    }
    return NextResponse.json({
      success: true,
      awarded: outcome.awarded,
      totalAwarded: outcome.totalAwarded,
      poolTotal: outcome.poolTotal,
      contestStatus: outcome.contestStatus,
    })
  } catch (error: any) {
    console.error('[POST /api/admin/contests/[id]/award] Error:', error?.message || error)
    return NextResponse.json({ error: 'Failed to award contest prizes' }, { status: 500 })
  }
}
