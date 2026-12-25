export const runtime = 'nodejs'

import { NextResponse } from 'next/server'
import { auth } from '@/auth'
import { prisma } from '@/lib/database/PrismaService'
import { getAdCreatorSharePct } from '@/lib/settings'

/**
 * GET /api/creator/earnings
 * Returns the author's earnings summary + payout history.
 */
export async function GET() {
  const session = await auth()
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const author = await prisma.author.findUnique({
    where: { userId: session.user.id },
    select: {
      id: true,
      earnings: {
        select: {
          totalRevenue: true,
          premiumRevenue: true,
          tipRevenue: true,
          contestRevenue: true,
          pendingPayout: true,
          lifetimePayout: true,
          totalImpressions: true,
          totalClicks: true,
          lastCalculatedAt: true,
        },
      },
      payouts: {
        orderBy: { createdAt: 'desc' },
        take: 20,
        select: {
          id: true,
          amount: true,
          status: true,
          method: true,
          transactionId: true,
          processedAt: true,
          createdAt: true,
        },
      },
    },
  })

  if (!author) {
    return NextResponse.json({ error: 'Author not found' }, { status: 404 })
  }

  // Monthly earnings for this creator — credited RevenueSplit amounts (their share
  // of settled ad revenue across works they own, collaborate on, or translated).
  const sixMonthsAgo = new Date()
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6)

  const monthlySplits = await prisma.revenueSplit.findMany({
    where: {
      payeeAuthorId: author.id,
      createdAt: { gte: sixMonthsAgo },
    },
    select: { createdAt: true, amount: true },
  })

  const byMonth: Record<string, number> = {}
  for (const row of monthlySplits) {
    const month = row.createdAt.toISOString().slice(0, 7)
    byMonth[month] = (byMonth[month] || 0) + Number(row.amount || 0)
  }

  // Also credit earnings accrued from authoring before split-ledger settlement ran
  // (legacy totalRevenue with no split rows): fold nothing extra here — the split
  // ledger is the source of truth from settlement onwards.

  const monthlyEarnings = Object.entries(byMonth)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, revenue]) => ({ month, revenue: parseFloat(revenue.toFixed(2)) }))

  const creatorSharePct = await getAdCreatorSharePct().catch(() => 70)

  // Recent tips received (latest 20) for the creator's earnings view
  const tips = await prisma.tip.findMany({
    where: { toAuthorId: author.id, status: 'completed' },
    orderBy: { createdAt: 'desc' },
    take: 20,
    select: {
      id: true,
      amount: true,
      creatorAmount: true,
      message: true,
      createdAt: true,
      work: { select: { id: true, title: true } },
      fromUser: { select: { username: true, displayName: true } },
    },
  })

  return NextResponse.json({
    earnings: author.earnings ?? {
      totalRevenue: 0,
      premiumRevenue: 0,
      tipRevenue: 0,
      contestRevenue: 0,
      pendingPayout: 0,
      lifetimePayout: 0,
      totalImpressions: 0,
      totalClicks: 0,
      lastCalculatedAt: null,
    },
    payouts: author.payouts,
    tips: tips.map((t) => ({
      id: t.id,
      amount: t.amount,
      creatorAmount: t.creatorAmount,
      message: t.message,
      createdAt: t.createdAt,
      work: t.work,
      from: t.fromUser?.displayName || t.fromUser?.username || 'Anonymous',
    })),
    monthlyEarnings,
    revenueShare: creatorSharePct / 100,
    minimumPayout: 10,
  })
}
