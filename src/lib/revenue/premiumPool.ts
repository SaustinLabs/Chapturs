/**
 * Chapturs Premium revenue pool — monthly distribution by reading time.
 *
 * Per the creator agreement (docs: 70/30):
 *   creatorPool   = gross Premium revenue collected in the month × creator share % (default 70)
 *   platformShare = gross − creatorPool
 *   Each author's cut = creatorPool × (their reading seconds ÷ total reading seconds)
 *   where reading seconds = Σ ReadingSession.durationSeconds for sessions that month,
 *   restricted to sessions by readers who are currently Premium subscribers.
 *
 * Idempotent per month: PremiumPoolRun.month is unique and the whole thing runs in
 * one transaction — re-running for a month already distributed is a no-op.
 * Leftover cents from rounding are given to the largest recipient so the sum
 * equals creatorPool exactly.
 */

import { prisma } from '@/lib/database/PrismaService'
import { getPremiumCreatorSharePct } from '@/lib/settings'

const round2 = (n: number) => Math.round(n * 100) / 100

export interface DistributeResult {
  month: string
  status: 'distributed' | 'already_distributed' | 'no_revenue' | 'no_reading_time'
  grossRevenue?: number
  creatorSharePct?: number
  creatorPool?: number
  platformShare?: number
  totalReadingSeconds?: number
  authors?: number
  topPayouts?: Array<{ authorId: string; amount: number; seconds: number }>
}

export function previousMonth(now = new Date()): string {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1))
  return d.toISOString().slice(0, 7)
}

export function isValidMonth(month: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(month)
}

export async function distributePremiumPool(month: string): Promise<DistributeResult> {
  if (!isValidMonth(month)) {
    throw new Error('month must be YYYY-MM')
  }
  const [y, m] = month.split('-').map(Number)
  const start = new Date(Date.UTC(y, m - 1, 1))
  const end = new Date(Date.UTC(y, m, 1))

  const existing = await prisma.premiumPoolRun.findUnique({ where: { month }, select: { id: true } })
  if (existing) return { month, status: 'already_distributed' }

  const gross = await prisma.premiumRevenue.aggregate({
    where: { periodMonth: month, status: 'paid' },
    _sum: { amount: true },
  })
  const grossRevenue = round2(Number(gross._sum.amount || 0))
  if (grossRevenue <= 0) return { month, status: 'no_revenue' }

  const creatorSharePct = await getPremiumCreatorSharePct()
  const creatorPool = round2(grossRevenue * (creatorSharePct / 100))
  const platformShare = round2(grossRevenue - creatorPool)

  // Reading time in the month, premium subscribers only (per creator agreement).
  const sessions = await prisma.readingSession.findMany({
    where: {
      sessionStart: { gte: start, lt: end },
      durationSeconds: { gt: 0 },
      user: { isPremium: true },
    },
    select: {
      durationSeconds: true,
      work: { select: { authorId: true } },
    },
  })

  const secondsByAuthor = new Map<string, number>()
  let totalReadingSeconds = 0
  for (const s of sessions) {
    const authorId = s.work?.authorId
    if (!authorId) continue
    const secs = Number(s.durationSeconds) || 0
    if (secs <= 0) continue
    secondsByAuthor.set(authorId, (secondsByAuthor.get(authorId) || 0) + secs)
    totalReadingSeconds += secs
  }

  if (totalReadingSeconds <= 0) return { month, status: 'no_reading_time' }

  const entries = Array.from(secondsByAuthor.entries()).sort((a, b) => b[1] - a[1])
  const payouts = entries.map(([authorId, seconds]) => ({
    authorId,
    seconds,
    sharePct: (seconds / totalReadingSeconds) * 100,
    amount: round2(creatorPool * (seconds / totalReadingSeconds)),
  }))

  // Reconcile rounding so the payouts sum exactly to creatorPool.
  const summed = payouts.reduce((sum, p) => sum + p.amount, 0)
  const diff = round2(creatorPool - summed)
  if (diff !== 0 && payouts.length > 0) {
    payouts[0].amount = round2(payouts[0].amount + diff)
  }

  try {
    await prisma.$transaction(async (tx) => {
      const run = await tx.premiumPoolRun.create({
        data: {
          month,
          grossRevenue,
          creatorSharePct,
          creatorPool,
          platformShare,
          totalReadingSeconds,
        },
        select: { id: true },
      })

      for (const p of payouts) {
        if (p.amount <= 0) continue

        // Winners may not have an Author wallet yet (e.g. never settled ads).
        let author = await tx.author.findUnique({ where: { id: p.authorId }, select: { id: true, userId: true } })
        if (!author) continue

        await tx.premiumPoolDistribution.create({
          data: {
            runId: run.id,
            month,
            authorId: p.authorId,
            readingSeconds: p.seconds,
            sharePct: p.sharePct,
            amount: p.amount,
          },
        })

        await tx.authorEarnings.upsert({
          where: { authorId: p.authorId },
          update: {
            premiumRevenue: { increment: p.amount },
            totalRevenue: { increment: p.amount },
            pendingPayout: { increment: p.amount },
            lastCalculatedAt: new Date(),
          },
          create: {
            authorId: p.authorId,
            premiumRevenue: p.amount,
            totalRevenue: p.amount,
            pendingPayout: p.amount,
            lastCalculatedAt: new Date(),
          },
        })

        await tx.notification.create({
          data: {
            userId: author.userId,
            type: 'new_subscriber',
            title: 'Premium pool payout',
            message: `You earned $${p.amount.toFixed(2)} from the ${month} Chapturs Premium pool (${Math.round(p.seconds / 60)} min read). It's been added to your creator balance.`,
            url: '/creator/monetization',
          },
        })
      }
    })
  } catch (err: any) {
    // Unique month race — another worker distributed it concurrently.
    if (err?.code === 'P2002') return { month, status: 'already_distributed' }
    throw err
  }

  return {
    month,
    status: 'distributed',
    grossRevenue,
    creatorSharePct,
    creatorPool,
    platformShare,
    totalReadingSeconds,
    authors: payouts.filter((p) => p.amount > 0).length,
    topPayouts: payouts.slice(0, 5),
  }
}
