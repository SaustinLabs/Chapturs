export const runtime = 'nodejs'

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/database/PrismaService'
import { getPremiumCreatorSharePct } from '@/lib/settings'

const CRON_SECRET = process.env.CRON_SECRET || process.env.ADMIN_BOOTSTRAP_PIN

/**
 * POST /api/cron/ops-check   (Authorization: Bearer CRON_SECRET)
 *
 * Daily money-pipeline watchdogs — the cron jobs (settle-ad-revenue,
 * premium-pool) otherwise fail silently into pm2 logs. Checks:
 *   1. Ad settlement stalled: platform impressions older than 2h still
 *      unsettled (settledAt null) — the 10-min settlement cron isn't running.
 *   2. Zero-split revenue: settled impressions with revenue > 0 but no
 *      RevenueSplit rows (credit lost).
 *   3. Premium pool missed: the previous UTC month has recorded premium
 *      revenue but no PremiumPoolRun (distribution didn't run by month end).
 * Emails ADMIN_EMAIL (Resend) when anything is wrong. Returns the checklist.
 */
export async function POST(req: NextRequest) {
  const token = req.headers.get('authorization')?.replace('Bearer ', '')
  if (!CRON_SECRET || token !== CRON_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const twoHoursAgo = new Date(Date.now() - 2 * 3600_000)
    const now = new Date()
    const prev = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1))
    const prevMonth = prev.toISOString().slice(0, 7)

    const [unsettledCount, oldestUnsettled, zeroSplitImpressions, prevRevenue, prevRun] =
      await Promise.all([
        prisma.adImpression.count({
          where: { adType: 'platform', settledAt: null, createdAt: { lt: twoHoursAgo } },
        }),
        prisma.adImpression.findFirst({
          where: { adType: 'platform', settledAt: null },
          orderBy: { createdAt: 'asc' },
          select: { createdAt: true },
        }),
        prisma.adImpression.count({
          where: { revenue: { gt: 0 }, splits: { none: {} } },
        }),
        prisma.premiumRevenue.aggregate({
          where: { periodMonth: prevMonth, status: 'paid' },
          _sum: { amount: true },
        }),
        prisma.premiumPoolRun.findUnique({ where: { month: prevMonth }, select: { id: true } }),
      ])

    const issues: string[] = []
    if (unsettledCount > 0) {
      issues.push(
        `${unsettledCount} platform ad impressions older than 2h are still unsettled` +
          (oldestUnsettled ? ` (oldest ${oldestUnsettled.createdAt.toISOString()})` : '') +
          ' — check /usr/local/bin/chapturs-cron.sh settle / pm2 logs.'
      )
    }
    if (zeroSplitImpressions > 0) {
      issues.push(`${zeroSplitImpressions} settled impressions have revenue > 0 but zero RevenueSplit rows — credits may be lost.`)
    }
    const prevGross = Number(prevRevenue._sum.amount || 0)
    if (prevGross > 0 && !prevRun) {
      issues.push(
        `Premium revenue of $${prevGross.toFixed(2)} recorded for ${prevMonth} but no PremiumPoolRun exists — run /api/cron/premium-pool?month=${prevMonth}.`
      )
    }

    if (issues.length > 0) {
      const adminEmail = process.env.ADMIN_EMAIL
      const resendKey = process.env.RESEND_API_KEY
      if (adminEmail && resendKey) {
        try {
          await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
              from: process.env.EMAIL_FROM || 'alerts@chapturs.com',
              to: [adminEmail],
              subject: `Chapturs ops-check: ${issues.length} issue(s) in the money pipeline`,
              text: `Chapturs daily money-pipeline check found ${issues.length} issue(s):\n\n- ${issues.join('\n- ')}\n\nChecklist: unsettled platform impressions >2h: ${unsettledCount}; zero-split settled impressions: ${zeroSplitImpressions}; ${prevMonth} premium revenue: $${prevGross.toFixed(2)}; pool run: ${prevRun ? 'yes' : 'missing'}.\n`,
            }),
          })
        } catch (err) {
          console.error('[ops-check] alert email failed:', err)
          // fall through — still return the issue list
        }
      }
    }

    return NextResponse.json({
      success: true,
      ok: issues.length === 0,
      issues,
      checks: {
        unsettledImpressionsOver2h: unsettledCount,
        zeroSplitSettledImpressions: zeroSplitImpressions,
        previousMonth: prevMonth,
        previousMonthPremiumRevenue: Math.round(prevGross * 100) / 100,
        previousMonthPoolRun: !!prevRun,
        premiumCreatorSharePct: await getPremiumCreatorSharePct(),
      },
    })
  } catch (error: any) {
    console.error('[ops-check] error:', error?.message || error)
    return NextResponse.json({ error: 'ops-check failed' }, { status: 500 })
  }
}
