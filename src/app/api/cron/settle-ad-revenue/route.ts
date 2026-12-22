export const runtime = 'nodejs'

/**
 * Ad revenue settlement cron.
 *
 * POST /api/cron/settle-ad-revenue
 * Protected by the CRON_SECRET bearer token (same as weekly-digest). Called by
 * the VPS crontab every 10 minutes; also safe to call by hand.
 *
 * Values pending AdImpression rows (revenue=0, settledAt=null) using the
 * configured eCPM, splits the creator pool across owner / collaborators /
 * credited translator (see src/lib/revenue/settlement.ts) and credits
 * AuthorEarnings wallets.
 */

import { NextRequest, NextResponse } from 'next/server'
import { settleAdRevenue } from '@/lib/revenue/settlement'

const CRON_SECRET = process.env.CRON_SECRET || process.env.ADMIN_BOOTSTRAP_PIN

export async function POST(req: NextRequest) {
  const token = req.headers.get('authorization')?.replace('Bearer ', '')
  if (!CRON_SECRET || token !== CRON_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const limitParam = Number(new URL(req.url).searchParams.get('limit'))
    const limit = Number.isFinite(limitParam) && limitParam > 0 ? Math.min(Math.floor(limitParam), 2000) : 500
    const result = await settleAdRevenue({ limit })
    return NextResponse.json({ success: true, ...result })
  } catch (error) {
    console.error('[settle-ad-revenue] error:', error)
    return NextResponse.json({ error: 'Settlement failed' }, { status: 500 })
  }
}
