export const runtime = 'nodejs'

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/database/PrismaService'

const CRON_SECRET = process.env.CRON_SECRET || process.env.ADMIN_BOOTSTRAP_PIN

/**
 * POST /api/cron/retention   (Authorization: Bearer <CRON_SECRET>)
 *   ?dryRun=1    count what would be pruned, change nothing
 *   ?days=N      override retention window (default 90; min 7)
 *   ?maxDays=31  max distinct days processed per table per run (bounds runtime)
 *
 * Growth control. The raw event tables (ad_impressions, reading_sessions) are
 * what actually scale with traffic (~1.2 KB per impression row). This job
 * rolls each old day into daily aggregates first, then deletes the raw day —
 * both inside one transaction per day, so a crash/retry can never double-count.
 *
 *   ad_impressions      -> ad_daily_rollups (day, workId, language: impressions, clicks, revenue)
 *   reading_sessions    -> reading_daily_rollups (day, userId, workId: sessions, duration, words)
 *
 * Money safety: RevenueSplit rows are NEVER deleted; their FK to ad_impressions
 * is ON DELETE SET NULL, so the ledger + earnings statements outlive the raw
 * impression rows. user_signals.sessionId is likewise SET NULL.
 */
export async function POST(req: NextRequest) {
  const token = req.headers.get('authorization')?.replace('Bearer ', '')
  if (!CRON_SECRET || token !== CRON_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const sp = req.nextUrl.searchParams
  const dryRun = sp.get('dryRun') === '1'
  const days = Math.max(7, Math.min(3650, Number(sp.get('days') || 90) || 90))
  const maxDays = Math.max(1, Math.min(366, Number(sp.get('maxDays') || 31) || 31))
  const cutoff = new Date(Date.now() - days * 86400000)

  const report = {
    retentionDays: days,
    cutoff: cutoff.toISOString(),
    dryRun,
    adImpressions: { days: 0, rolled: 0, deleted: 0, rowsOld: 0, moreDaysPending: false },
    readingSessions: { days: 0, rolled: 0, deleted: 0, rowsOld: 0, moreDaysPending: false },
  }

  try {
    // ---------- ad_impressions -> ad_daily_rollups ----------
    if (dryRun) {
      report.adImpressions.rowsOld = await prisma.adImpression.count({
        where: { createdAt: { lt: cutoff } },
      })
    } else {
      const dayRows = await prisma.$queryRaw<{ day: Date }[]>`
        SELECT DISTINCT date_trunc('day', "createdAt") AS day
        FROM ad_impressions
        WHERE "createdAt" < ${cutoff}
        ORDER BY day ASC
        LIMIT ${maxDays + 1}
      `
      report.adImpressions.moreDaysPending = dayRows.length > maxDays
      for (const { day } of dayRows.slice(0, maxDays)) {
        const dayStart = new Date(day)
        const dayEnd = new Date(dayStart.getTime() + 86400000)
        const [, deleted] = await prisma.$transaction([
          prisma.$executeRaw`
            INSERT INTO ad_daily_rollups (day, "workId", language, impressions, clicks, revenue)
            SELECT date_trunc('day', "createdAt") AS day,
                   "workId",
                   COALESCE(NULLIF(language, ''), 'en') AS language,
                   COUNT(*)::int,
                   SUM(CASE WHEN clicked THEN 1 ELSE 0 END)::int,
                   COALESCE(SUM(revenue), 0)
            FROM ad_impressions
            WHERE "createdAt" >= ${dayStart} AND "createdAt" < ${dayEnd}
            GROUP BY 1, 2, 3
            ON CONFLICT (day, "workId", language) DO UPDATE SET
              impressions = ad_daily_rollups.impressions + EXCLUDED.impressions,
              clicks      = ad_daily_rollups.clicks + EXCLUDED.clicks,
              revenue     = ad_daily_rollups.revenue + EXCLUDED.revenue
          `,
          prisma.$executeRaw`
            DELETE FROM ad_impressions
            WHERE "createdAt" >= ${dayStart} AND "createdAt" < ${dayEnd}
          `,
        ])
        report.adImpressions.days += 1
        report.adImpressions.deleted += Number(deleted)
      }
    }

    // ---------- reading_sessions -> reading_daily_rollups ----------
    if (dryRun) {
      report.readingSessions.rowsOld = await prisma.readingSession.count({
        where: { sessionStart: { lt: cutoff } },
      })
    } else {
      const dayRows = await prisma.$queryRaw<{ day: Date }[]>`
        SELECT DISTINCT date_trunc('day', "sessionStart") AS day
        FROM reading_sessions
        WHERE "sessionStart" < ${cutoff}
        ORDER BY day ASC
        LIMIT ${maxDays + 1}
      `
      report.readingSessions.moreDaysPending = dayRows.length > maxDays
      for (const { day } of dayRows.slice(0, maxDays)) {
        const dayStart = new Date(day)
        const dayEnd = new Date(dayStart.getTime() + 86400000)
        const [, deleted] = await prisma.$transaction([
          prisma.$executeRaw`
            INSERT INTO reading_daily_rollups (day, "userId", "workId", sessions, "durationSeconds", "wordsRead")
            SELECT date_trunc('day', "sessionStart") AS day,
                   "userId",
                   "workId",
                   COUNT(*)::int,
                   COALESCE(SUM("durationSeconds"), 0)::int,
                   COALESCE(SUM("wordsRead"), 0)::int
            FROM reading_sessions
            WHERE "sessionStart" >= ${dayStart} AND "sessionStart" < ${dayEnd}
            GROUP BY 1, 2, 3
            ON CONFLICT (day, "userId", "workId") DO UPDATE SET
              sessions        = reading_daily_rollups.sessions + EXCLUDED.sessions,
              "durationSeconds" = reading_daily_rollups."durationSeconds" + EXCLUDED."durationSeconds",
              "wordsRead"     = reading_daily_rollups."wordsRead" + EXCLUDED."wordsRead"
          `,
          prisma.$executeRaw`
            DELETE FROM reading_sessions
            WHERE "sessionStart" >= ${dayStart} AND "sessionStart" < ${dayEnd}
          `,
        ])
        report.readingSessions.days += 1
        report.readingSessions.deleted += Number(deleted)
      }
    }

    console.log('[retention]', JSON.stringify(report))
    return NextResponse.json({ success: true, ...report })
  } catch (error) {
    console.error('[retention] failed', error)
    return NextResponse.json(
      { error: 'Retention run failed', ...report },
      { status: 500 }
    )
  }
}
