export const runtime = 'nodejs'

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/database/PrismaService'
import { auth } from '@/auth'
import { logCollaborationActivity } from '@/lib/collaborationActivity'
import { createDraftSections } from '@/lib/import/createSections'
import { fetchUrlImport, ImportSourceError } from '@/lib/import/urlSource'
import { checkRateLimitAsync } from '@/lib/api/errorHandling'

/**
 * POST /api/works/[id]/import/url
 * Body: { url: string, splitPattern?: string }
 * Imports chapters from a public link: Google Docs ("anyone with the link"),
 * plain-text / HTML pages, or RoyalRoad (best-effort — Cloudflare often blocks
 * automated fetches; the error message tells writers to paste/upload instead).
 * Same permissions + draft-section creation as the paste importer.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: workId } = await params
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 })
    }
    const dbUserId = session.user.id

    const work = await prisma.work.findUnique({
      where: { id: workId },
      include: {
        author: { select: { userId: true } },
        collaborators: {
          where: { userId: dbUserId, status: 'active' },
          select: { permissions: true },
          take: 1,
        },
      },
    })
    if (!work) return NextResponse.json({ error: 'Work not found' }, { status: 404 })

    const isOwner = work.author?.userId === dbUserId
    let canEdit = false
    if (!isOwner && work.collaborators.length > 0) {
      try {
        canEdit = !!JSON.parse(work.collaborators[0].permissions || '{}').canEdit
      } catch { canEdit = false }
    }
    if (!isOwner && !canEdit) {
      return NextResponse.json({ error: 'Forbidden: insufficient permissions' }, { status: 403 })
    }

    try {
      await checkRateLimitAsync(`import-url:${dbUserId}`, 10, 10 * 60_000)
    } catch {
      return NextResponse.json({ error: 'Too many URL imports — try again in a few minutes.' }, { status: 429 })
    }

    const body = await request.json().catch(() => ({}))
    const url = typeof body?.url === 'string' ? body.url.trim() : ''
    const splitPattern = typeof body?.splitPattern === 'string' && body.splitPattern.trim() ? body.splitPattern.trim() : undefined
    if (!url) return NextResponse.json({ error: 'A URL is required' }, { status: 400 })

    let result
    try {
      result = await fetchUrlImport(url, { splitPattern })
    } catch (err) {
      if (err instanceof ImportSourceError) {
        return NextResponse.json({ error: err.message }, { status: err.status })
      }
      throw err
    }

    if (result.chapters.length === 0) {
      return NextResponse.json({ error: 'Nothing to import was found at that link.' }, { status: 400 })
    }

    const created = await createDraftSections(workId, result.chapters)

    logCollaborationActivity({
      workId,
      userId: dbUserId,
      action: 'imported_sections',
      details: { count: created.length, source: result.source, url },
    }).catch(() => {})

    return NextResponse.json({
      success: true,
      count: created.length,
      source: result.source,
      note: result.note || null,
      chapters: created.map((s) => ({ id: s.id, title: s.title, chapterNumber: s.chapterNumber, wordCount: s.wordCount })),
    })
  } catch (error: any) {
    console.error('[import/url] error:', error?.message || error)
    return NextResponse.json({ error: 'URL import failed' }, { status: 500 })
  }
}
