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

/**
 * GET /api/translations
 * List fan translations for the Translation Hub.
 *   ?status=pending  → translations not yet reviewed / not the default for the language
 *   ?status=reviewed → translations approved as the default for their language
 *   ?status=all      → everything
 *   ?lang=xx         → filter by target language
 *
 * Backed by FanTranslation — the same records the reader serves.
 */
export async function GET(request: NextRequest) {
  const requestId = generateRequestId()

  try {
    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status') || 'pending'
    const language = searchParams.get('lang')

    const where: Record<string, unknown> = {}
    if (language) where.languageCode = language
    if (status === 'pending') where.isDefaultForLanguage = false
    else if (status === 'reviewed' || status === 'completed') where.isDefaultForLanguage = true

    const rows = await prisma.fanTranslation.findMany({
      where,
      include: {
        section: {
          select: {
            title: true,
            workId: true,
            work: { select: { title: true } }
          }
        },
        translator: { select: { username: true, displayName: true } }
      },
      orderBy: { updatedAt: 'desc' },
      take: 50
    })

    const translations = rows.map((r: any) => ({
      id: r.id,
      language: r.languageCode,
      tier: r.tier,
      status: r.status,
      isReviewed: r.isDefaultForLanguage,
      isDefaultForLanguage: r.isDefaultForLanguage,
      machineGenerated: r.tier === 'TIER_1_OFFICIAL' || !r.translatorId,
      qualityOverall: r.qualityOverall,
      ratingCount: r.ratingCount,
      editCount: r.editCount,
      translatedTitle: r.translatedTitle,
      translator: r.translator ? (r.translator.displayName || r.translator.username) : null,
      workId: r.workId,
      chapterId: r.chapterId,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
      section: {
        title: r.section?.title ?? '',
        workId: r.section?.workId ?? r.workId,
        work: { title: r.section?.work?.title ?? '' }
      }
    }))

    return createSuccessResponse({ translations }, 'Translations retrieved', requestId)
  } catch (error) {
    return createErrorResponse(error, requestId)
  }
}
