/**
 * Contest judging & prize awarding — pure business logic (no auth), called by
 * POST /api/admin/contests/[id]/award after the admin gate.
 *
 * Responsibilities:
 *  - record placement/score per entry
 *  - pool ad revenue once: adRevenueShare% of the settled ad revenue earned by
 *    the entered works during the contest window → added to prizePool
 *    (Contest.adRevenueFunded guards against double-funding)
 *  - compute each prize from prizeSplit × pool (remaining pool capped)
 *  - credit the winner's AuthorEarnings (contestRevenue/totalRevenue/pendingPayout)
 *  - notify winners, mark entries paidOut, complete the contest on 1st place
 * Idempotent: entries already paidOut are skipped (no double-credit).
 */
import { prisma } from '@/lib/database/PrismaService'

const round2 = (n: number) => Math.round(n * 100) / 100

export interface PlacementInput {
  entryId: string
  placement: number
  score?: number | null
}

export interface AwardResult {
  ok: true
  awarded: Array<{ entryId: string; placement: number; prize: number; userId: string }>
  totalAwarded: number
  poolTotal: number
  contestStatus: string
}

export type AwardOutcome =
  | AwardResult
  | { ok: false; status: number; error: string }

export async function awardContestPrizes(contestId: string, placements: PlacementInput[]): Promise<AwardOutcome> {
  if (!Array.isArray(placements) || placements.length === 0) {
    return { ok: false, status: 400, error: 'placements[] is required' }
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
    return { ok: false, status: 404, error: 'Contest not found' }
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

  const awarded: AwardResult['awarded'] = []
  let firstPlaceAwarded = false

  for (const item of placements) {
    const entryId = typeof item?.entryId === 'string' ? item.entryId : ''
    const placement = Number(item?.placement)
    const score =
      item?.score !== undefined && item?.score !== null && Number.isFinite(Number(item.score))
        ? Number(item.score)
        : null

    const entry = entryById.get(entryId)
    if (!entry) {
      return { ok: false, status: 400, error: `Entry ${entryId || '(missing)'} is not part of this contest` }
    }
    if (!Number.isInteger(placement) || placement < 1) {
      return { ok: false, status: 400, error: 'placement must be a positive integer' }
    }
    if (entry.paidOut) {
      // already finalized — skip silently (idempotent re-submit)
      continue
    }

    const pct = percentByPlace.get(placement) ?? 0
    const rawPrize = round2(poolTotal * (pct / 100))
    const prize = Math.min(rawPrize, remainingPool)
    remainingPool = round2(remainingPool - prize)

    let credited = false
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
      credited = true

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
    if (!credited) continue

    awarded.push({ entryId: entry.id, placement, prize, userId: entry.userId })
    if (placement === 1) firstPlaceAwarded = true
  }

  if (firstPlaceAwarded && contest.status !== 'completed') {
    await prisma.contest.update({ where: { id: contestId }, data: { status: 'completed' } })
  }

  return {
    ok: true,
    awarded,
    totalAwarded: round2(awarded.reduce((sum, a) => sum + a.prize, 0)),
    poolTotal: round2(poolTotal),
    contestStatus: firstPlaceAwarded ? 'completed' : contest.status,
  }
}
