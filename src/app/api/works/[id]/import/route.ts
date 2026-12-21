export const runtime = 'nodejs'

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/database/PrismaService'
import { auth } from '@/auth'
import { logCollaborationActivity } from '@/lib/collaborationActivity'
import { 
  createErrorResponse, 
  createSuccessResponse, 
  generateRequestId,
  ApiError,
  ApiErrorType
} from '@/lib/api/errorHandling'


interface ImportChapter { title: string; content: string }

const HEADING_RE = new RegExp(
  '^\\s*(chapter|ch\\.?|part|section|book)\\s+' +
  '(\\d{1,4}|[ivxlcdm]+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty)' +
  '\\b(.*)$',
  'i'
)
const NUMBERED_HEADING_RE = /^\s*(\d{1,3})[.)]\s+(.+)$/
// Named front/back-matter sections commonly used as chapter breaks
const SPECIAL_HEADING_RE = /^\s*(prologue|epilogue|interlude|afterword|preface|prelude|introduction|author'?s note)(\s*[:\u2014\u2013-]\s*.*)?$/i
// "Chapter Alpha: First Wind" — a named (non-numbered) chapter heading; kept
// narrow (short, Title-case, no sentence punctuation) to avoid splitting prose
const NAMED_CHAPTER_RE = /^[Cc][Hh][Aa][Pp][Tt][Ee][Rr]\s+[A-Z0-9][^.!?]{0,50}$/

function countWords(text: string): number {
  const trimmed = text.trim()
  if (!trimmed) return 0
  return trimmed.split(/\s+/).length
}

function matchHeading(line: string): boolean {
  if (!line) return false
  if (SPECIAL_HEADING_RE.test(line)) return true
  if (HEADING_RE.test(line)) return true
  if (NAMED_CHAPTER_RE.test(line)) return true
  // "1. Chapter title" style headings — only short lines so numbered prose lists aren't split
  if (line.length <= 100 && NUMBERED_HEADING_RE.test(line)) return true
  return false
}

/**
 * Split a manuscript into chapters using line-based heading detection.
 * Keeps the full heading line as the chapter title ("Chapter 1: The Beginning")
 * and preserves any text before the first heading as a "Front Matter" chapter.
 */
function splitManuscript(text: string): ImportChapter[] {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/)
  const chapters: ImportChapter[] = []
  let preamble: string[] = []
  let current: { title: string; lines: string[] } | null = null

  const flush = () => {
    if (!current) return
    const content = current.lines.join('\n').trim()
    if (content) chapters.push({ title: current.title, content })
    current = null
  }

  for (const line of lines) {
    if (matchHeading(line.trim())) {
      flush()
      current = { title: line.trim(), lines: [] }
    } else if (current) {
      current.lines.push(line)
    } else {
      preamble.push(line)
    }
  }
  flush()

  if (chapters.length === 0) {
    const body = text.trim()
    return body ? [{ title: 'Imported Chapter', content: body }] : []
  }

  const pre = preamble.join('\n').trim()
  if (pre) chapters.unshift({ title: 'Front Matter', content: pre })
  return chapters
}

/**
 * Split with a user-supplied regex. Works with or without capture groups:
 * the matched delimiter ends the previous chapter and titles the next one
 * (capture group 1 is used as the title if present, otherwise "Chapter N").
 */
function splitWithPattern(text: string, pattern: string): ImportChapter[] {
  let re: RegExp
  try {
    re = new RegExp(pattern, 'gmi')
  } catch {
    throw new ApiError('Invalid split pattern', 400, ApiErrorType.VALIDATION_ERROR)
  }

  const matches = [...text.matchAll(re)]
  if (matches.length === 0) return []

  const chapters: ImportChapter[] = []
  const preamble = text.slice(0, matches[0].index ?? 0).trim()
  if (preamble) chapters.push({ title: 'Front Matter', content: preamble })

  let n = 0
  for (let i = 0; i < matches.length; i++) {
    const m = matches[i]
    const start = (m.index ?? 0) + m[0].length
    const end = i + 1 < matches.length ? (matches[i + 1].index ?? text.length) : text.length
    const body = text.slice(start, end).trim()
    n++
    if (!body) continue
    const captured = m.slice(1).find((g) => typeof g === 'string' && g.trim())?.trim()
    chapters.push({ title: captured || `Chapter ${n}`, content: body })
  }
  return chapters
}

/**
 * POST /api/works/[id]/import
 * Bulk import chapters from a single text file/input
 * Splits by "Chapter" or "Section" markers
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const requestId = generateRequestId()
  const { id: workId } = await params


  try {
    const session = await auth()
    if (!session?.user?.id) {
      throw new ApiError('Authentication required', 401, ApiErrorType.AUTHENTICATION_ERROR)
    }
    const dbUserId = session.user.id
    // Fetch work with author and active collaborator (if any)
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
    if (!work) {
      throw new ApiError('Work not found', 404, ApiErrorType.NOT_FOUND_ERROR)
    }
    const isOwner = work.author?.userId === dbUserId
    let canEdit = false
    if (!isOwner && work.collaborators.length > 0) {
      try {
        const perms = JSON.parse(work.collaborators[0].permissions || '{}')
        canEdit = !!perms.canEdit
      } catch { canEdit = false }
    }
    if (!isOwner && !canEdit) {
      throw new ApiError('Forbidden: insufficient permissions', 403, ApiErrorType.AUTHORIZATION_ERROR)
    }
    const body = await request.json()
    const { text, splitPattern } = body
    if (typeof text !== 'string' || !text.trim()) {
      throw new ApiError('No text provided for import', 400, ApiErrorType.VALIDATION_ERROR)
    }

    const chapters = splitPattern
      ? splitWithPattern(text, splitPattern)
      : splitManuscript(text)

    if (chapters.length === 0) {
      throw new ApiError('Could not find any chapters to import', 400, ApiErrorType.VALIDATION_ERROR)
    }

    // Fetch highest existing chapter number to continue
    const lastSection = await prisma.section.findFirst({
      where: { workId },
      orderBy: { chapterNumber: 'desc' }
    })
    let currentChapterNum = (lastSection?.chapterNumber || 0) + 1

    const { computeContentHash } = await import('@/lib/content-hash')
    const sectionsToCreate = chapters.map((chapter) => {
      const content = JSON.stringify([{ type: 'prose', text: chapter.content }])
      return {
        title: chapter.title.slice(0, 200),
        // Canonical block shape used by ChapterBlockRenderer / the editor ({ type, text })
        content,
        contentHash: computeContentHash(content),
        wordCount: countWords(chapter.content),
        chapterNumber: currentChapterNum++,
        workId,
        status: 'draft',
      }
    })

    // Create many
    const created = await Promise.all(
      sectionsToCreate.map(data => prisma.section.create({ data }))
    )
    // Log collaboration activity (fire-and-forget)
    logCollaborationActivity({
      workId,
      userId: dbUserId,
      action: 'imported_sections',
      details: { count: created.length },
    }).catch(() => {})
    return createSuccessResponse({ count: created.length }, `Successfully imported ${created.length} chapters`, requestId)
  } catch (error) {
    return createErrorResponse(error, requestId)
  }
}
