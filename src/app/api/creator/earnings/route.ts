export const runtime = 'nodejs'

import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'
import { prisma } from '@/lib/database/PrismaService'
import { getAdCreatorSharePct } from '@/lib/settings'

/**
 * GET /api/creator/earnings
 * Returns the author's earnings summary + payout history.
 */
export async function GET(request: NextRequest) {
  const wantCsv = new URL(request.url).searchParams.get('format') === 'csv'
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

  // ── Earnings statement: source-by-source month breakdown (ads / tips / premium / contests) ──
  const [allSplits, paidTips, premiumDists, contestWins] = await Promise.all([
    prisma.revenueSplit.findMany({
      where: { payeeAuthorId: author.id },
      select: { createdAt: true, amount: true, role: true },
    }),
    prisma.tip.findMany({
      where: { toAuthorId: author.id, status: 'completed' },
      select: { createdAt: true, creatorAmount: true },
    }),
    prisma.premiumPoolDistribution.findMany({
      where: { authorId: author.id },
      select: { month: true, amount: true },
    }),
    prisma.contestEntry.findMany({
      where: { userId: session.user.id, paidOut: true, prizeAmount: { gt: 0 } },
      select: { prizeAmount: true, contest: { select: { endDate: true } } },
    }),
  ])

  type Row = { month: string; ads: number; tips: number; premium: number; contests: number; total: number }
  const statementMap = new Map<string, Row>()
  const rowFor = (month: string): Row => {
    let row = statementMap.get(month)
    if (!row) {
      row = { month, ads: 0, tips: 0, premium: 0, contests: 0, total: 0 }
      statementMap.set(month, row)
    }
    return row
  }
  for (const sp of allSplits) rowFor(sp.createdAt.toISOString().slice(0, 7)).ads += Number(sp.amount) || 0
  for (const t of paidTips) rowFor(t.createdAt.toISOString().slice(0, 7)).tips += Number(t.creatorAmount) || 0
  for (const d of premiumDists) rowFor(d.month).premium += Number(d.amount) || 0
  for (const c of contestWins) rowFor(c.contest.endDate.toISOString().slice(0, 7)).contests += Number(c.prizeAmount) || 0

  const statement: Row[] = Array.from(statementMap.values())
    .map((r) => ({
      month: r.month,
      ads: Math.round(r.ads * 100) / 100,
      tips: Math.round(r.tips * 100) / 100,
      premium: Math.round(r.premium * 100) / 100,
      contests: Math.round(r.contests * 100) / 100,
      total: Math.round((r.ads + r.tips + r.premium + r.contests) * 100) / 100,
    }))
    .sort((a, b) => b.month.localeCompare(a.month))

  if (wantCsv) {
    const header = 'month,ads,tips,premium,contests,total'
    const lines = statement.map((r) => [r.month, r.ads.toFixed(2), r.tips.toFixed(2), r.premium.toFixed(2), r.contests.toFixed(2), r.total.toFixed(2)].join(','))
    const csv = [header, ...lines].join('\n') + '\n'
    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="chapturs-earnings-${new Date().toISOString().slice(0, 10)}.csv"`,
        'Cache-Control': 'no-store',
      },
    })
  }

  return NextResponse.json({
    statement,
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
