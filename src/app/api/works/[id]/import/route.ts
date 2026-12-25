export const runtime = 'nodejs'

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/database/PrismaService'
import { auth } from '@/auth'
import { logCollaborationActivity } from '@/lib/collaborationActivity'
import { splitManuscript, splitWithPattern } from '@/lib/import/manuscript'
import { createDraftSections } from '@/lib/import/createSections'
import {
  createErrorResponse,
  createSuccessResponse,
  generateRequestId,
  ApiError,
  ApiErrorType
} from '@/lib/api/errorHandling'

/**
 * POST /api/works/[id]/import
 * Bulk import chapters from a single text input (paste, uploaded docx/pdf/txt via
 * /api/upload/parse-document, or fetched via /api/works/[id]/import/url).
 * Splits by "Chapter"/"Section" markers or a custom regex.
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

    let chapters
    try {
      chapters = splitPattern ? splitWithPattern(text, splitPattern) : splitManuscript(text)
    } catch (e: any) {
      throw new ApiError(e?.message || 'Invalid split pattern', 400, ApiErrorType.VALIDATION_ERROR)
    }

    if (chapters.length === 0) {
      throw new ApiError('Could not find any chapters to import', 400, ApiErrorType.VALIDATION_ERROR)
    }

    const created = await createDraftSections(workId, chapters)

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
