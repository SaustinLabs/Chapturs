import { prisma } from '@/lib/database/PrismaService'
import { extractPlainText } from '@/lib/content-hash'
import { scanForContradictions, extractLore, buildCanonSummary, LoreMasterContext } from './lore-master-client'
import { flagContradiction, createCanonEntry } from './canon-repository'
import { logWorldInfo, logWorldWarn, logWorldError } from '@/lib/observability/world-logger'

// ── Types ─────────────────────────────────────────────────────────────────────

export interface ScanResult {
  worldId: string
  scannedWorkId: string
  scannedSectionId?: string
  flagsCreated: number
  skipped: boolean
  reason?: string
}

export interface ExtractResult {
  worldId: string
  created: number
  skipped: boolean
  reason?: string
}

// Max characters of chapter text sent to the model (~4k tokens). World
// chapters are capped at 15k chars by default, so this covers a full chapter;
// the cap just protects against out-of-spec content.
const MAX_SCAN_CHARS = 16000

// ── Shared: load world + canon context for a section in a Living World ───────

async function loadSectionWorldContext(sectionId: string) {
  const section = await prisma.section.findUnique({
    where: { id: sectionId },
    select: {
      id: true,
      workId: true,
      content: true,
      title: true,
      work: {
        select: {
          id: true,
          livingWorldId: true,
          author: { select: { userId: true } },
        },
      },
    },
  })
  if (!section) return { skipped: true as const, reason: 'Section not found' }
  const worldId = section.work.livingWorldId
  if (!worldId) return { skipped: true as const, reason: 'Work not in a Living World' }

  const world = await prisma.livingWorld.findUnique({
    where: { id: worldId },
    select: {
      id: true,
      title: true,
      theBeginning: true,
      theEnd: true,
      founderId: true,
      canonEntries: {
        where: { status: { in: ['canon', 'proposed'] } },
        select: { entryType: true, title: true, content: true, status: true },
        orderBy: { createdAt: 'asc' },
        take: 60,
      },
    },
  })
  if (!world) return { skipped: true as const, reason: 'World not found' }
  if (world.canonEntries.length === 0) {
    return { skipped: true as const, reason: 'No canon entries to scan against', worldId }
  }

  const text = extractPlainText(section.content).slice(0, MAX_SCAN_CHARS)
  if (!text.trim()) return { skipped: true as const, reason: 'No content to scan', worldId }

  const context: LoreMasterContext = {
    worldTitle: world.title,
    theBeginning: world.theBeginning,
    theEnd: world.theEnd,
    canonSummary: buildCanonSummary(world.canonEntries),
  }

  return { skipped: false as const, section, world, worldId, text, context }
}

// ── Contradiction scan: one newly-published chapter vs. established canon ────

export async function scanSectionForContradictions(sectionId: string): Promise<ScanResult> {
  const empty = (reason?: string, worldId = ''): ScanResult => ({
    worldId,
    scannedWorkId: '',
    scannedSectionId: sectionId,
    flagsCreated: 0,
    skipped: true,
    reason,
  })

  let loaded
  try {
    loaded = await loadSectionWorldContext(sectionId)
  } catch (err) {
    logWorldError('contradiction_scan_load_error', { worldId: '', workId: '', err: String(err) })
    return empty('Load failed')
  }
  if (loaded.skipped) return empty(loaded.reason, loaded.worldId ?? '')

  const { section, worldId, text, context } = loaded
  logWorldInfo('contradiction_scan_start', {
    worldId,
    workId: section.workId,
    sectionId,
    textLength: text.length,
  })

  let scanResult
  try {
    scanResult = await scanForContradictions(context, text)
  } catch (err) {
    logWorldError('contradiction_scan_llm_error', { worldId, workId: section.workId, err: String(err) })
    return { ...empty('LLM scan failed', worldId), scannedWorkId: section.workId }
  }

  if (!scanResult.hasContradictions || scanResult.flags.length === 0) {
    logWorldInfo('contradiction_scan_clean', { worldId, workId: section.workId, sectionId })
    return { worldId, scannedWorkId: section.workId, scannedSectionId: sectionId, flagsCreated: 0, skipped: false }
  }

  let created = 0
  for (const flag of scanResult.flags) {
    try {
      await flagContradiction({
        worldId,
        description: `[${String(flag.severity).toUpperCase()}] ${flag.description}`,
        sourceWorkId: section.workId,
        sourceSectionId: sectionId,
      })
      created++
    } catch (err) {
      logWorldWarn('contradiction_flag_persist_error', { worldId, flag, err: String(err) })
    }
  }

  logWorldInfo('contradiction_scan_complete', { worldId, workId: section.workId, sectionId, flagsCreated: created })
  return { worldId, scannedWorkId: section.workId, scannedSectionId: sectionId, flagsCreated: created, skipped: false }
}

// ── Lore extraction: new canon entries (proposed, awaiting council review) ────

export async function extractLoreForSection(sectionId: string): Promise<ExtractResult> {
  let loaded
  try {
    loaded = await loadSectionWorldContext(sectionId)
  } catch (err) {
    logWorldError('lore_extract_load_error', { worldId: '', workId: '', err: String(err) })
    return { worldId: '', created: 0, skipped: true, reason: 'Load failed' }
  }
  if (loaded.skipped) return { worldId: loaded.worldId ?? '', created: 0, skipped: true, reason: loaded.reason }

  const { section, world, worldId, text, context } = loaded
  logWorldInfo('lore_extract_start', { worldId, workId: section.workId, sectionId, textLength: text.length })

  let result
  try {
    result = await extractLore(context, text)
  } catch (err) {
    logWorldError('lore_extract_llm_error', { worldId, workId: section.workId, err: String(err) })
    return { worldId, created: 0, skipped: true, reason: 'LLM extraction failed' }
  }

  const seen = new Set(world.canonEntries.map((e) => e.title.trim().toLowerCase()))
  let created = 0
  for (const entry of result.entries) {
    const key = entry.title.trim().toLowerCase()
    if (!key || seen.has(key)) continue
    seen.add(key)
    try {
      await createCanonEntry({
        worldId,
        entryType: entry.entryType,
        title: entry.title,
        content: entry.content,
        sourceWorkId: section.workId,
        sourceSectionId: section.id,
        createdById: world.founderId,
        status: 'proposed',
      })
      created++
    } catch (err) {
      logWorldWarn('lore_entry_persist_error', { worldId, entry: entry.title, err: String(err) })
    }
  }

  logWorldInfo('lore_extract_complete', { worldId, workId: section.workId, sectionId, candidates: result.entries.length, created })
  return { worldId, created, skipped: false }
}

// ── One-shot entry point used after a chapter is published ────────────────────

export async function runLivingWorldPostPublish(sectionId: string): Promise<void> {
  try {
    await scanSectionForContradictions(sectionId)
  } catch (err) {
    logWorldError('post_publish_scan_failed', { worldId: '', workId: '', sectionId, err: String(err) })
  }
  try {
    await extractLoreForSection(sectionId)
  } catch (err) {
    logWorldError('post_publish_extract_failed', { worldId: '', workId: '', sectionId, err: String(err) })
  }
}

// ── Scan a single work for canon contradictions (kept for manual/console use) ─

export async function scanWorkForContradictions(workId: string): Promise<ScanResult> {
  const work = await prisma.work.findUnique({
    where: { id: workId },
    select: {
      id: true,
      title: true,
      livingWorldId: true,
      sections: {
        where: { status: 'published' },
        select: { id: true, content: true },
        orderBy: { chapterNumber: 'asc' },
        take: 5, // Scan first 5 published sections to keep token cost manageable
      },
    },
  })

  if (!work?.livingWorldId) {
    return { worldId: '', scannedWorkId: workId, flagsCreated: 0, skipped: true, reason: 'Work not in a Living World' }
  }

  const worldId = work.livingWorldId

  const world = await prisma.livingWorld.findUnique({
    where: { id: worldId },
    select: {
      title: true,
      theBeginning: true,
      theEnd: true,
      canonEntries: {
        where: { status: { in: ['canon', 'proposed'] } },
        select: { entryType: true, title: true, content: true, status: true },
        take: 60,
      },
    },
  })

  if (!world) {
    return { worldId, scannedWorkId: workId, flagsCreated: 0, skipped: true, reason: 'World not found' }
  }

  if (world.canonEntries.length === 0) {
    return { worldId, scannedWorkId: workId, flagsCreated: 0, skipped: true, reason: 'No canon entries to scan against' }
  }

  const textToScan = work.sections
    .map((s: { id: string; content: unknown }) => extractPlainText(s.content))
    .join('\n\n')
    .slice(0, MAX_SCAN_CHARS)

  if (!textToScan.trim()) {
    return { worldId, scannedWorkId: workId, flagsCreated: 0, skipped: true, reason: 'No content to scan' }
  }

  const context: LoreMasterContext = {
    worldTitle: world.title,
    theBeginning: world.theBeginning,
    theEnd: world.theEnd,
    canonSummary: buildCanonSummary(world.canonEntries),
  }

  logWorldInfo('contradiction_scan_start', { worldId, workId, textLength: textToScan.length })

  let scanResult
  try {
    scanResult = await scanForContradictions(context, textToScan)
  } catch (err) {
    logWorldError('contradiction_scan_llm_error', { worldId, workId, err: String(err) })
    return { worldId, scannedWorkId: workId, flagsCreated: 0, skipped: true, reason: 'LLM scan failed' }
  }

  if (!scanResult.hasContradictions || scanResult.flags.length === 0) {
    logWorldInfo('contradiction_scan_clean', { worldId, workId })
    return { worldId, scannedWorkId: workId, flagsCreated: 0, skipped: false }
  }

  let created = 0
  for (const flag of scanResult.flags) {
    try {
      await flagContradiction({
        worldId,
        description: `[${flag.severity.toUpperCase()}] ${flag.description}`,
        sourceWorkId: workId,
      })
      created++
    } catch (err) {
      logWorldWarn('contradiction_flag_persist_error', { worldId, flag, err: String(err) })
    }
  }

  logWorldInfo('contradiction_scan_complete', { worldId, workId, flagsCreated: created })
  return { worldId, scannedWorkId: workId, flagsCreated: created, skipped: false }
}

// ── Batch scan all works in a world ──────────────────────────────────────────

export async function scanWorldForContradictions(worldId: string): Promise<ScanResult[]> {
  const works = await prisma.work.findMany({
    where: { livingWorldId: worldId, status: { in: ['ongoing', 'completed'] } },
    select: { id: true },
  })

  const results: ScanResult[] = []
  for (const work of works) {
    const result = await scanWorkForContradictions(work.id)
    results.push(result)
  }
  return results
}
