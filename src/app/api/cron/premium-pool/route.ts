export const runtime = 'nodejs'

import { NextRequest, NextResponse } from 'next/server'
import { distributePremiumPool, previousMonth, isValidMonth } from '@/lib/revenue/premiumPool'

const CRON_SECRET = process.env.CRON_SECRET || process.env.ADMIN_BOOTSTRAP_PIN

/**
 * POST /api/cron/premium-pool[?month=YYYY-MM]
 * Distributes the Chapturs Premium creator pool for a month (default: previous
 * UTC month) by premium-subscriber reading time. Protected by CRON_SECRET.
 * Idempotent: a month already distributed returns status 'already_distributed'.
 */
export async function POST(req: NextRequest) {
  const token = req.headers.get('authorization')?.replace('Bearer ', '')
  if (!CRON_SECRET || token !== CRON_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const url = new URL(req.url)
    let month = url.searchParams.get('month')
    if (!month) {
      const body = await req.json().catch(() => null)
      month = body?.month || null
    }
    month = month || previousMonth()
    if (!isValidMonth(month!)) {
      return NextResponse.json({ error: 'month must be YYYY-MM' }, { status: 400 })
    }
    const result = await distributePremiumPool(month!)
    return NextResponse.json({ success: true, ...result })
  } catch (error) {
    console.error('[premium-pool cron] error:', error)
    return NextResponse.json({ error: 'Premium pool distribution failed' }, { status: 500 })
  }
}
