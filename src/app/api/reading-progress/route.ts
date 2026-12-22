export const runtime = 'nodejs'

import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'
import { prisma } from '@/lib/database/PrismaService'

const clamp01 = (n: number) => Math.max(0, Math.min(1, n))

/** GET /api/reading-progress?workId=xxx — return last-read section + resume position for a work */
export async function GET(request: NextRequest) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ sectionId: null, progress: 0, scrollFraction: null })

  const workId = request.nextUrl.searchParams.get('workId')
  if (!workId) return NextResponse.json({ error: 'workId required' }, { status: 400 })

  const record = await prisma.readingHistory.findUnique({
    where: { userId_workId: { userId: session.user.id, workId } },
    select: { sectionId: true, progress: true, scrollFraction: true, lastReadAt: true },
  })

  return NextResponse.json({
    sectionId: record?.sectionId ?? null,
    progress: record?.progress ?? 0,
    scrollFraction: record?.scrollFraction ?? null,
    lastReadAt: record?.lastReadAt ?? null,
  })
}

/**
 * POST /api/reading-progress — record the last-read section and, optionally,
 * the scroll bookmark (scrollFraction, 0..1) inside that section.
 *
 * `progress` / `scrollFraction` may be omitted: the existing value is kept
 * when the section is unchanged (so simply opening a chapter doesn't wipe the
 * saved bookmark) and reset when moving to a different section.
 */
export async function POST(request: NextRequest) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ ok: false }, { status: 401 })

  let body: { workId?: string; sectionId?: string; progress?: number; scrollFraction?: number | null }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const { workId, sectionId } = body
  if (!workId || !sectionId) {
    return NextResponse.json({ error: 'workId and sectionId required' }, { status: 400 })
  }

  // Guard the (workId, sectionId) pair: the section must belong to the work.
  const section = await prisma.section.findUnique({
    where: { id: sectionId },
    select: { workId: true },
  })
  if (!section || section.workId !== workId) {
    return NextResponse.json({ error: 'sectionId does not belong to workId' }, { status: 400 })
  }

  const existing = await prisma.readingHistory.findUnique({
    where: { userId_workId: { userId: session.user.id, workId } },
    select: { sectionId: true, progress: true, scrollFraction: true },
  })
  const sameSection = existing?.sectionId === sectionId

  // ReadingHistory.progress is stored as a 0-100 percentage. Older clients sent
  // a 0-1 fraction (the reader page used to divide by 100) — accept both and
  // store percent so stats bars / recommendation thresholds agree.
  let progress: number
  if (typeof body.progress === 'number' && Number.isFinite(body.progress)) {
    const raw = body.progress
    progress = Math.max(0, Math.min(100, Math.round(raw > 0 && raw <= 1 ? raw * 100 : raw)))
  } else {
    progress = sameSection ? existing?.progress ?? 0 : 0
  }

  let scrollFraction: number | null
  if (typeof body.scrollFraction === 'number' && Number.isFinite(body.scrollFraction)) {
    scrollFraction = Math.round(clamp01(body.scrollFraction) * 1000) / 1000
  } else if (body.scrollFraction === null) {
    scrollFraction = null
  } else {
    scrollFraction = sameSection ? existing?.scrollFraction ?? null : null
  }

  await prisma.readingHistory.upsert({
    where: { userId_workId: { userId: session.user.id, workId } },
    update: { sectionId, progress, scrollFraction, lastReadAt: new Date() },
    create: { userId: session.user.id, workId, sectionId, progress, scrollFraction, lastReadAt: new Date() },
  })

  return NextResponse.json({ ok: true })
}
