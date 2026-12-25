export const runtime = 'nodejs'

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/database/PrismaService'
import { auth } from '@/auth'
import { denyUnlessVerifiedAdmin } from '@/lib/admin/guard'

const round2 = (n: number) => Math.round(n * 100) / 100

/**
 * POST /api/admin/contests/[id]/award
 * Body: { placements: [{ entryId: string, placement: number, score?: number }] }
 *
 * Records each entry's final placement/score, computes its prize from the
 * contest's prizeSplit (e.g. [{"place":1,"percent":50}, ...]) × prizePool,
 * credits the winner's AuthorEarnings (contestRevenue / totalRevenue /
 * pendingPayout), notifies them, and marks the entry paidOut. The contest is
 * flipped to 'completed' once a 1st-place entry has been awarded.
 *
 * Idempotent: an entry already paidOut is skipped (no double-credit).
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
    const placements = Array.isArray(body?.placements) ? body.placements : []

    if (placements.length === 0) {
      return NextResponse.json({ error: 'placements[] is required' }, { status: 400 })
    }

    const contest = await prisma.contest.findUnique({
      where: { id: contestId },
      select: {
        id: true,
        title: true,
        status: true,
        prizePool: true,
        prizeSplit: true,
        startDate: true,
        endDate: true,
        adRevenueShare: true,
        adRevenueFunded: true,
        entries: {
          select: {
            id: true,
            userId: true,
            workId: true,
            placement: true,
            prizeAmount: true,
            paidOut: true,
          },
        },
      },
    })
    if (!contest) {
      return NextResponse.json({ error: 'Contest not found' }, { status: 404 })
    }

    // Parse prizeSplit → Map<place, percent>
    let split: Array<{ place: number; percent: number }> = []
    try {
      const parsed = typeof contest.prizeSplit === 'string' ? JSON.parse(contest.prizeSplit) : contest.prizeSplit
      if (Array.isArray(parsed)) {
        split = parsed
          .map((s: any) => ({ place: Number(s?.place), percent: Number(s?.percent) }))
          .filter((s) => Number.isFinite(s.place) && Number.isFinite(s.percent) && s.place >= 1)
      }
    } catch {
      split = []
    }
    const percentByPlace = new Map<number, number>()
    for (const s of split) percentByPlace.set(s.place, s.percent)

    // Contest ad-revenue pooling (creator agreement §5.6): adRevenueShare% of the
    // settled ad revenue earned by the entered works during the contest window is
    // added to the prize pool once, right before prizes are computed.
    let poolTotal = Number(contest.prizePool || 0)
    if (
      Number(contest.adRevenueShare || 0) > 0 &&
      Number(contest.adRevenueFunded || 0) === 0 &&
      contest.entries.length > 0
    ) {
      const workIds = Array.from(new Set(contest.entries.map((e) => e.workId).filter(Boolean)))
      const windowEnd = new Date(Math.min(Date.now(), new Date(contest.endDate).getTime()))
      if (workIds.length > 0 && windowEnd > new Date(contest.startDate)) {
        const adAgg = await prisma.adImpression.aggregate({
          where: {
            workId: { in: workIds },
            settledAt: { not: null },
            createdAt: { gte: new Date(contest.startDate), lte: windowEnd },
          },
          _sum: { revenue: true },
        })
        const adBase = round2(Number(adAgg._sum.revenue || 0))
        const funded = round2(adBase * (Number(contest.adRevenueShare) / 100))
        if (funded > 0) {
          const claimedPool = await prisma.contest.updateMany({
            where: { id: contestId, adRevenueFunded: 0 },
            data: { adRevenueFunded: funded, prizePool: { increment: funded } },
          })
          if (claimedPool.count > 0) poolTotal = round2(poolTotal + funded)
        }
      }
    }

    const entryById = new Map(contest.entries.map((e) => [e.id, e]))
    const alreadyAwarded = contest.entries
      .filter((e) => e.paidOut)
      .reduce((sum, e) => sum + Number(e.prizeAmount || 0), 0)
    let remainingPool = Math.max(0, round2(poolTotal - alreadyAwarded))

    const awarded: Array<{ entryId: string; placement: number; prize: number; userId: string }> = []
    let firstPlaceAwarded = false

    for (const item of placements) {
      const entryId = typeof item?.entryId === 'string' ? item.entryId : ''
      const placement = Number(item?.placement)
      const score = item?.score !== undefined && item?.score !== null && Number.isFinite(Number(item.score))
        ? Number(item.score)
        : null

      const entry = entryById.get(entryId)
      if (!entry) {
        return NextResponse.json({ error: `Entry ${entryId || '(missing)'} is not part of this contest` }, { status: 400 })
      }
      if (!Number.isInteger(placement) || placement < 1) {
        return NextResponse.json({ error: 'placement must be a positive integer' }, { status: 400 })
      }
      if (entry.paidOut) {
        // already finalized — skip silently (idempotent re-submit)
        continue
      }

      const pct = percentByPlace.get(placement) ?? 0
      const rawPrize = round2(poolTotal * (pct / 100))
      const prize = Math.min(rawPrize, remainingPool)
      remainingPool = round2(remainingPool - prize)

      await prisma.$transaction(async (tx) => {
        const claimed = await tx.contestEntry.updateMany({
          where: { id: entry.id, paidOut: false },
          data: {
            placement,
            ...(score !== null ? { score } : {}),
            prizeAmount: prize,
            paidOut: true,
          },
        })
        if (claimed.count === 0) return

        if (prize > 0) {
          // Credit the winner's creator wallet — ensure they have an Author row.
          let author = await tx.author.findUnique({ where: { userId: entry.userId }, select: { id: true } })
          if (!author) {
            author = await tx.author.create({ data: { userId: entry.userId }, select: { id: true } })
          }
          await tx.authorEarnings.upsert({
            where: { authorId: author.id },
            update: {
              contestRevenue: { increment: prize },
              totalRevenue: { increment: prize },
              pendingPayout: { increment: prize },
              lastCalculatedAt: new Date(),
            },
            create: {
              authorId: author.id,
              contestRevenue: prize,
              totalRevenue: prize,
              pendingPayout: prize,
              lastCalculatedAt: new Date(),
            },
          })
          await tx.notification.create({
            data: {
              userId: entry.userId,
              type: 'new_subscriber',
              title: 'Contest prize awarded',
              message: `You placed #${placement} in "${contest.title}" and won $${prize.toFixed(2)}. It's been added to your creator balance.`,
              url: '/creator/monetization',
            },
          })
        }
      })

      awarded.push({ entryId: entry.id, placement, prize, userId: entry.userId })
      if (placement === 1) firstPlaceAwarded = true
    }

    if (firstPlaceAwarded && contest.status !== 'completed') {
      await prisma.contest.update({ where: { id: contestId }, data: { status: 'completed' } })
    }

    return NextResponse.json({
      success: true,
      awarded,
      totalAwarded: round2(awarded.reduce((sum, a) => sum + a.prize, 0)),
      poolTotal: round2(poolTotal),
      contestStatus: firstPlaceAwarded ? 'completed' : contest.status,
    })
  } catch (error: any) {
    console.error('[POST /api/admin/contests/[id]/award] Error:', error?.message || error)
    return NextResponse.json({ error: 'Failed to award contest prizes' }, { status: 500 })
  }
}
