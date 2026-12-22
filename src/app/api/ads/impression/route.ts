export const runtime = 'nodejs'

import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'
import { prisma } from '@/lib/database/PrismaService'
import { isBotUserAgent, getClientIp, hashIp, bumpWindow } from '@/lib/analytics/viewGuard'

const LANG_RE = /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$/

/**
 * POST /api/ads/impression
 * Records an ad impression that later becomes creator revenue at settlement
 * (src/lib/revenue/settlement.ts). Integrity rules:
 *   - bot / script user agents are ignored
 *   - per-IP burst (60/min) and per-viewer hourly cap (100/h)
 *   - one impression per viewer per section+placement per 10 minutes
 *   - authorId + section ownership come from the DB, never the client payload
 *   - `language` (the language the chapter was rendered in) is stored so the
 *     revenue split can credit a credited fan-translator.
 */
export async function POST(request: NextRequest) {
  try {
    const session = await auth()
    const userId = session?.user?.id ?? null

    if (isBotUserAgent(request.headers.get('user-agent'))) {
      return NextResponse.json({ success: true, skipped: 'bot' })
    }

    const ipHash = hashIp(getClientIp(request))
    const viewer = userId || `ip:${ipHash}`

    const burst = await bumpWindow(`imp:burst:${ipHash}`, 60)
    if (burst > 60) {
      return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 })
    }
    const hourly = await bumpWindow(`imp:hour:${viewer}`, 3600)
    if (hourly > 100) {
      return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 })
    }

    const body = await request.json()
    const { type, workId, placement, chapterId } = body
    const language =
      typeof body?.language === 'string' && LANG_RE.test(body.language) ? body.language.slice(0, 12) : null

    if (!type || !workId || !chapterId) {
      return NextResponse.json({ error: 'Missing required fields: type, workId, chapterId' }, { status: 400 })
    }

    // Resolve author + section ownership from the DB — never trust the client's authorId.
    const work = await prisma.work.findUnique({ where: { id: workId }, select: { id: true, authorId: true } })
    if (!work) {
      return NextResponse.json({ error: 'Work not found' }, { status: 404 })
    }
    const authorId = work.authorId

    const section = await prisma.section.findUnique({
      where: { id: chapterId },
      select: { workId: true },
    })
    if (!section || section.workId !== workId) {
      return NextResponse.json({ error: 'chapterId does not belong to workId' }, { status: 400 })
    }
    const sectionId: string = chapterId
    const placementName = typeof placement === 'string' && placement ? placement.slice(0, 40) : 'inline'

    // One impression per viewer per section+placement per 10 minutes.
    const uniq = await bumpWindow(`imp:uniq:${workId}:${sectionId}:${placementName}:${viewer}`, 600)
    if (uniq > 1) {
      return NextResponse.json({ success: true, duplicate: true })
    }

    await prisma.adImpression.create({
      data: {
        userId,
        authorId,
        workId,
        sectionId,
        placement: placementName,
        adType: type,
        revenue: 0, // assigned at settlement (cron: /api/cron/settle-ad-revenue)
        clicked: false,
        language: language && language.toLowerCase() !== 'en' ? language : null,
      },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Ad impression error:', error)
    return NextResponse.json(
      { error: 'Failed to record impression' },
      { status: 500 }
    )
  }
}
