export const runtime = 'nodejs'

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/database/PrismaService'
import { translateOnDemand, translateBatchChunked } from '@/lib/translation'

// Short-lived in-memory cache keyed by `${workId}:${chapterId}:${lang}`
const aiCache = new Map<string, { translatedContent: any[]; translatedTitle: string; translationId?: string }>()

// ---------------------------------------------------------------------------
// Rate limiter — max 20 translation calls per IP per hour
// Uses a simple sliding-window counter stored in process memory.
// Good enough without Redis; resets on server restart.
// ---------------------------------------------------------------------------
const RATE_LIMIT = 20
const RATE_WINDOW_MS = 60 * 60 * 1000 // 1 hour

interface RateEntry { count: number; windowStart: number }
const rateLimitMap = new Map<string, RateEntry>()

function isRateLimited(ip: string): boolean {
  const now = Date.now()
  const entry = rateLimitMap.get(ip)
  if (!entry || now - entry.windowStart > RATE_WINDOW_MS) {
    rateLimitMap.set(ip, { count: 1, windowStart: now })
    return false
  }
  if (entry.count >= RATE_LIMIT) return true
  entry.count++
  return false
}

// Periodically purge stale entries to prevent unbounded growth
setInterval(() => {
  const now = Date.now()
  for (const [key, entry] of rateLimitMap) {
    if (now - entry.windowStart > RATE_WINDOW_MS) rateLimitMap.delete(key)
  }
}, RATE_WINDOW_MS)
// ---------------------------------------------------------------------------

/**
 * Section content is stored in a few historical shapes:
 *   - { blocks: [ { type, text } ] }          (editor / uploader)
 *   - [ { type, text } ]                       (older editor saves)
 *   - [ { type, data: { text } } ]             (bulk import, legacy)
 * Normalise to an array of blocks and locate the text inside each block.
 */
function unwrapBlocks(parsed: any): any[] {
  // Content is normally a JSON string/array/object, but a few legacy rows are
  // double-encoded (a JSON string containing JSON text) — unwrap those too.
  let value = parsed
  for (let depth = 0; depth < 3 && typeof value === 'string'; depth++) {
    try { value = JSON.parse(value) } catch { return [] }
  }
  if (Array.isArray(value)) return value
  if (value && Array.isArray(value.blocks)) return value.blocks
  if (value && Array.isArray(value.content)) return value.content
  return []
}

function getBlockText(block: any): string {
  if (!block || typeof block !== 'object') return ''
  if (typeof block.text === 'string') return block.text
  if (typeof block.content === 'string') return block.content
  if (block.data && typeof block.data.text === 'string') return block.data.text
  return ''
}

function setBlockText(block: any, text: string): any {
  if (typeof block.text === 'string') return { ...block, text }
  if (typeof block.content === 'string') return { ...block, content: text }
  if (block.data && typeof block.data.text === 'string') return { ...block, data: { ...block.data, text } }
  return block
}

async function generateAITranslation(
  originalTitle: string,
  originalContent: any[],
  lang: string
): Promise<{ translatedTitle: string; translatedContent: any[] }> {
  // Translate title
  const translatedTitle = await translateOnDemand(originalTitle, lang)

  // Extract text from each block; leave non-text blocks untouched
  const blockTexts = originalContent.map(getBlockText)
  const indexes = blockTexts.map((t, i) => (t.trim() ? i : -1)).filter((i) => i >= 0)

  // Translate only the non-empty blocks, chunked automatically for long chapters
  const translatedTexts = indexes.length
    ? await translateBatchChunked(indexes.map((i) => blockTexts[i]), lang)
    : []

  const translatedContent = originalContent.map((block) => ({ ...block }))
  indexes.forEach((idx, k) => {
    const t = translatedTexts[k]
    if (typeof t === 'string' && t.trim()) {
      translatedContent[idx] = setBlockText(translatedContent[idx], t)
    }
  })

  return { translatedTitle, translatedContent }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ workId: string; chapterId: string }> }
) {
  try {
    const { workId, chapterId } = await params
    const { searchParams } = new URL(request.url)
    const lang = searchParams.get('lang') || 'en'

    // Fetch chapter/section data (moved before language check so English works)
    const section = await prisma.section.findUnique({
      where: { id: chapterId },
      select: {
        title: true,
        content: true,
        defaultTranslationIdByLanguage: true,
      },
    })

    if (!section) {
      return NextResponse.json({ error: 'Chapter not found' }, { status: 404 })
    }

    // If English, return original content directly
    const parsedContent = typeof section.content === 'string' ? JSON.parse(section.content) : section.content

    if (lang === 'en') {
      const blocks = unwrapBlocks(parsedContent)
      return NextResponse.json({ language: 'en', title: section.title, content: blocks, source: 'original' })
    }

    // --- Existence check (?check=1): never triggers an LLM call. ---
    // The reader calls this first to decide between using a stored translation
    // and asking the user before spending an AI translation request.
    if (searchParams.get('check') === '1') {
      let defaults: Record<string, string> = {}
      try {
        defaults = section.defaultTranslationIdByLanguage ? JSON.parse(section.defaultTranslationIdByLanguage) : {}
      } catch { defaults = {} }
      if (defaults[lang]) {
        const tr = await prisma.fanTranslation.findUnique({
          where: { id: defaults[lang] },
          select: { id: true, translatedTitle: true, tier: true },
        })
        if (tr) return NextResponse.json({ available: true, title: tr.translatedTitle, translationId: tr.id, source: tr.tier })
      }
      const existing = await prisma.fanTranslation.findFirst({
        where: { chapterId, languageCode: lang, status: 'active' },
        orderBy: { updatedAt: 'desc' },
        select: { id: true, translatedTitle: true, tier: true },
      })
      if (existing) return NextResponse.json({ available: true, title: existing.translatedTitle, translationId: existing.id, source: existing.tier })
      if (aiCache.has(`${workId}:${chapterId}:${lang}`)) return NextResponse.json({ available: true, source: 'TIER_1_OFFICIAL' })
      return NextResponse.json({ available: false })
    }

    // --- Rate limit check (applied before any LLM work) ---
    const ip =
      request.headers.get('x-forwarded-for')?.split(',')[0].trim() ??
      request.headers.get('x-real-ip') ??
      'unknown'

    if (isRateLimited(ip)) {
      return NextResponse.json(
        { error: 'Too many translation requests. Please wait before translating more chapters.' },
        { status: 429 }
      )
    }

    // Check if there is a default translation for this language
    let defaultTransId = null
    if (section.defaultTranslationIdByLanguage) {
      const defaults =
        typeof section.defaultTranslationIdByLanguage === 'string'
          ? JSON.parse(section.defaultTranslationIdByLanguage)
          : section.defaultTranslationIdByLanguage
      defaultTransId = defaults[lang] || null
    }

    if (defaultTransId) {
      const translation = await prisma.fanTranslation.findUnique({
        where: { id: defaultTransId },
        select: { translatedTitle: true, translatedContent: true, tier: true },
      })
      if (translation) {
        let stored: any = []
        try { stored = JSON.parse(translation.translatedContent) } catch { stored = [] }
        return NextResponse.json({
          language: lang,
          title: translation.translatedTitle,
          content: unwrapBlocks(stored),
          source: translation.tier,
          translationId: defaultTransId,
        })
      }
    }

    // Check process-level cache (avoids duplicate LLM calls within same deploy)
    const cacheKey = `${workId}:${chapterId}:${lang}`
    const cached = aiCache.get(cacheKey)
    if (cached) {
      return NextResponse.json({
        language: lang,
        title: cached.translatedTitle,
        content: cached.translatedContent,
        source: 'TIER_1_OFFICIAL',
        translationId: cached.translationId ?? null,
      })
    }

    // Generate AI translation
    const originalTitle = section.title
    const originalContent = unwrapBlocks(parsedContent)
    if (originalContent.length === 0) {
      return NextResponse.json({ error: 'Chapter has no content to translate' }, { status: 422 })
    }
    const { translatedTitle, translatedContent } = await generateAITranslation(
      originalTitle,
      originalContent,
      lang
    )

    // Persist to DB so future requests skip the LLM entirely.
    // Uses upsert to handle the unique(chapterId, languageCode, tier) constraint.
    // translatorId is null — AI translations have no user FK.
    // Awaited so we can capture the DB id for the rating/suggestion UI.
    let dbTranslationId: string | null = null
    try {
      const saved = await prisma.fanTranslation.upsert({
        where: { chapterId_languageCode_tier: { chapterId, languageCode: lang, tier: 'TIER_1_OFFICIAL' } },
        create: {
          workId,
          chapterId,
          languageCode: lang,
          status: 'active',
          tier: 'TIER_1_OFFICIAL',
          translatorId: null,
          translatedTitle,
          translatedContent: JSON.stringify(translatedContent),
          qualityOverall: 0,
          ratingCount: 0,
          editCount: 0,
        },
        update: {
          translatedTitle,
          translatedContent: JSON.stringify(translatedContent),
          updatedAt: new Date(),
        },
        select: { id: true },
      })
      dbTranslationId = saved.id
    } catch (e) {
      console.error('Failed to persist AI translation:', e)
    }

    // Store in process cache (with id for subsequent cached responses)
    aiCache.set(cacheKey, { translatedTitle, translatedContent, translationId: dbTranslationId ?? undefined })

    return NextResponse.json({
      language: lang,
      title: translatedTitle,
      content: translatedContent,
      source: 'TIER_1_OFFICIAL',
      translationId: dbTranslationId,
    })
  } catch (error) {
    console.error('Translation content fetch failed:', error)
    return NextResponse.json(
      { error: 'Failed to fetch translation' },
      { status: 500 }
    )
  }
}

