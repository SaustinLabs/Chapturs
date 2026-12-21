export const runtime = 'nodejs'

import { NextRequest, NextResponse } from 'next/server'
import { prisma as _prisma } from '@/lib/database/PrismaService'
const prisma = _prisma as any
import { auth } from '@/auth'
import { 
  createErrorResponse, 
  createSuccessResponse, 
  generateRequestId,
  ApiError,
  ApiErrorType
} from '@/lib/api/errorHandling'

function toBlocks(parsed: any): any[] {
  if (Array.isArray(parsed)) return parsed
  if (parsed && Array.isArray(parsed.blocks)) return parsed.blocks
  if (parsed && Array.isArray(parsed.content)) return parsed.content
  return []
}

function parseContent(raw: any): any[] {
  let value = raw
  for (let depth = 0; depth < 3 && typeof value === 'string'; depth++) {
    try { value = JSON.parse(value) } catch { return [] }
  }
  return toBlocks(value)
}

/**
 * GET /api/translations/[id]
 * Fan-translation details plus the source chapter content for review.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const requestId = generateRequestId()
  const { id } = await params

  try {
    const row = await prisma.fanTranslation.findUnique({
      where: { id },
      include: {
        chapter: {
          select: {
            id: true,
            title: true,
            content: true,
            workId: true,
            work: { select: { title: true } }
          }
        },
        translator: { select: { username: true, displayName: true } }
      }
    })

    if (!row) throw new ApiError('Translation not found', 404, ApiErrorType.NOT_FOUND_ERROR)

    const translation = {
      id: row.id,
      language: row.languageCode,
      tier: row.tier,
      status: row.status,
      isReviewed: row.isDefaultForLanguage,
      isDefaultForLanguage: row.isDefaultForLanguage,
      translatedTitle: row.translatedTitle,
      qualityOverall: row.qualityOverall,
      ratingCount: row.ratingCount,
      editCount: row.editCount,
      translationNotes: row.translationNotes,
      translator: row.translator ? (row.translator.displayName || row.translator.username) : null,
      workId: row.workId,
      chapterId: row.chapterId,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      content: parseContent(row.translatedContent),
      rawTranslatedContent: row.translatedContent,
      section: {
        id: row.chapter?.id ?? row.chapterId,
        title: row.chapter?.title ?? '',
        workId: row.chapter?.workId ?? row.workId,
        work: { title: row.chapter?.work?.title ?? '' },
        content: parseContent(row.chapter?.content)
      }
    }

    return createSuccessResponse({ translation }, 'Translation details retrieved', requestId)
  } catch (error) {
    return createErrorResponse(error, requestId)
  }
}

/**
 * PATCH /api/translations/[id]
 * Save edits to a translation; `isReviewed: true` approves it as the default
 * translation for its language on that chapter (what readers see).
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const requestId = generateRequestId()
  const { id } = await params

  try {
    const session = await auth()
    if (!session?.user?.id) {
      throw new ApiError('Authentication required', 401, ApiErrorType.AUTHENTICATION_ERROR)
    }

    const body = await request.json()
    const { content, isReviewed } = body

    const existing = await prisma.fanTranslation.findUnique({
      where: { id },
      select: { id: true, chapterId: true, languageCode: true, editCount: true }
    })
    if (!existing) throw new ApiError('Translation not found', 404, ApiErrorType.NOT_FOUND_ERROR)

    const data: Record<string, unknown> = {}
    if (content !== undefined) {
      data.translatedContent = typeof content === 'string' ? content : JSON.stringify(content)
      data.editCount = (existing.editCount || 0) + 1
    }
    if (isReviewed) {
      data.isDefaultForLanguage = true
      data.status = 'active'
    }

    const translation = await prisma.fanTranslation.update({
      where: { id },
      data,
      select: {
        id: true,
        languageCode: true,
        isDefaultForLanguage: true,
        status: true,
        editCount: true,
        updatedAt: true
      }
    })

    // Approving makes this the chapter's default translation for that language
    if (isReviewed) {
      const section = await prisma.section.findUnique({
        where: { id: existing.chapterId },
        select: { defaultTranslationIdByLanguage: true }
      })
      let defaults: Record<string, string> = {}
      try {
        defaults = JSON.parse(section?.defaultTranslationIdByLanguage || '{}')
      } catch { defaults = {} }
      defaults[existing.languageCode] = id
      await prisma.section.update({
        where: { id: existing.chapterId },
        data: { defaultTranslationIdByLanguage: JSON.stringify(defaults) }
      })
    }

    return createSuccessResponse({ translation }, 'Translation updated', requestId)
  } catch (error) {
    return createErrorResponse(error, requestId)
  }
}
