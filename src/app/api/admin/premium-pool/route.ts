export const runtime = 'nodejs'

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/database/PrismaService'
import { auth } from '@/auth'
import { denyUnlessVerifiedAdmin } from '@/lib/admin/guard'
import { distributePremiumPool, previousMonth, isValidMonth } from '@/lib/revenue/premiumPool'

/**
 * GET /api/admin/premium-pool
 * Premium revenue recorded per month, pool runs, and the current reading-time
 * preview for the next distribution.
 *
 * POST /api/admin/premium-pool  { month?: 'YYYY-MM' }
 * Run (or re-check) the distribution for a month. Idempotent per month.
 * (Admin verified + role admin, same gate as the rest of /api/admin/*.)
 */
export async function GET(_request: NextRequest) {
  try {
    const session = await auth()
    const __adminDenied = await denyUnlessVerifiedAdmin()
    if (__adminDenied) return __adminDenied
    if (!session?.user || (session.user as any).role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const [revenueByMonth, runs, premiumReaders] = await Promise.all([
      prisma.premiumRevenue.groupBy({
        by: ['periodMonth'],
        where: { status: 'paid' },
        _sum: { amount: true },
        _count: true,
        orderBy: { periodMonth: 'desc' },
        take: 12,
      }),
      prisma.premiumPoolRun.findMany({
        orderBy: { month: 'desc' },
        take: 12,
        include: {
          _count: { select: { distributions: true } },
          distributions: {
            orderBy: { amount: 'desc' },
            take: 3,
            include: { author: { select: { id: true, user: { select: { username: true, displayName: true } } } } },
          },
        },
      }),
      prisma.user.count({ where: { isPremium: true } }),
    ])

    return NextResponse.json({
      success: true,
      premiumReaders,
      revenueByMonth: revenueByMonth.map((r) => ({
        month: r.periodMonth,
        gross: Math.round((r._sum.amount || 0) * 100) / 100,
        invoices: r._count,
      })),
      runs,
    })
  } catch (error: any) {
    console.error('[admin/premium-pool GET] error:', error?.message || error)
    return NextResponse.json({ error: 'Failed to load premium pool data' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth()
    const __adminDenied = await denyUnlessVerifiedAdmin()
    if (__adminDenied) return __adminDenied
    if (!session?.user || (session.user as any).role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json().catch(() => ({}))
    const month: string = body?.month || previousMonth()
    if (!isValidMonth(month)) {
      return NextResponse.json({ error: 'month must be YYYY-MM' }, { status: 400 })
    }
    const result = await distributePremiumPool(month)
    return NextResponse.json({ success: true, ...result })
  } catch (error: any) {
    console.error('[admin/premium-pool POST] error:', error?.message || error)
    return NextResponse.json({ error: 'Premium pool distribution failed' }, { status: 500 })
  }
}
