import OpenAI from 'openai'

const openrouter = new OpenAI({
  apiKey: process.env.OPENROUTER_API_KEY!,
  baseURL: 'https://openrouter.ai/api/v1',
  defaultHeaders: {
    'HTTP-Referer': 'https://chapturs.com',
    'X-Title': 'Chapturs',
  },
})

// Cheap, high-context model by default. Override with LORE_MASTER_MODEL
// (e.g. a stronger model for a launch-quality pass) without a code change.
const LORE_MASTER_MODEL = process.env.LORE_MASTER_MODEL || 'deepseek/deepseek-v4.1-flash-1214'
const MAX_TOKENS = 1024
const MAX_EXTRACT_TOKENS = 2048

// Rough per-1M-token prices used only for the spend log line; not billing.
const PRICE_IN_PER_M = Number(process.env.LORE_MASTER_PRICE_IN_PER_M || 0.02)
const PRICE_OUT_PER_M = Number(process.env.LORE_MASTER_PRICE_OUT_PER_M || 0.1)

function logUsage(kind: string, model: string, usage: { prompt_tokens?: number; completion_tokens?: number } | undefined) {
  const prompt = usage?.prompt_tokens ?? 0
  const completion = usage?.completion_tokens ?? 0
  const usd = (prompt * PRICE_IN_PER_M + completion * PRICE_OUT_PER_M) / 1e6
  console.log(
    '[lore-master]',
    JSON.stringify({ kind, model, promptTokens: prompt, completionTokens: completion, estUsd: Number(usd.toFixed(6)) }),
  )
}

// ── Types ─────────────────────────────────────────────────────────────────────

export interface LoreMasterContext {
  worldTitle: string
  theBeginning?: string | null
  theEnd?: string | null
  canonSummary: string // pre-formatted string of canon facts
}

export interface LoreMasterQueryResult {
  answer: string
  confidence: 'high' | 'medium' | 'low' | 'uncertain'
  relevantFacts: string[]
}

export interface ContradictionScanResult {
  hasContradictions: boolean
  flags: Array<{
    description: string
    severity: 'minor' | 'major' | 'critical'
    relatedFacts: string[]
  }>
}

// ── Query mode: answer a writer's question about the lore ─────────────────────

export async function queryLore(
  context: LoreMasterContext,
  question: string,
): Promise<LoreMasterQueryResult> {
  const systemPrompt = `You are the Lore Master for the fictional universe "${context.worldTitle}".
You have deep knowledge of this world's canon and help writers stay consistent.

${context.theBeginning ? `THE BEGINNING: ${context.theBeginning}` : ''}
${context.theEnd ? `THE END: ${context.theEnd}` : ''}

ESTABLISHED CANON:
${context.canonSummary || '(No canon entries yet)'}

Answer the writer's question about this universe. Be precise and cite which canon facts informed your answer.
If a question cannot be answered from established canon, say so clearly.
Respond in JSON: { "answer": "...", "confidence": "high|medium|low|uncertain", "relevantFacts": ["fact1", ...] }`

  const completion = await openrouter.chat.completions.create({
    model: LORE_MASTER_MODEL,
    max_tokens: MAX_TOKENS,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: question },
    ],
    response_format: { type: 'json_object' },
  })

  logUsage('query', LORE_MASTER_MODEL, completion.usage)

  const raw = completion.choices[0]?.message?.content ?? '{}'
  try {
    const parsed = JSON.parse(raw) as Partial<LoreMasterQueryResult>
    return {
      answer: parsed.answer ?? 'Unable to answer',
      confidence: parsed.confidence ?? 'uncertain',
      relevantFacts: parsed.relevantFacts ?? [],
    }
  } catch {
    return { answer: raw, confidence: 'uncertain', relevantFacts: [] }
  }
}

// ── Scan mode: detect contradictions in a body of text ───────────────────────

export async function scanForContradictions(
  context: LoreMasterContext,
  newText: string,
): Promise<ContradictionScanResult> {
  const systemPrompt = `You are the Lore Master for the fictional universe "${context.worldTitle}".
Analyse a new piece of writing for contradictions against established canon.

${context.theBeginning ? `THE BEGINNING: ${context.theBeginning}` : ''}
${context.theEnd ? `THE END: ${context.theEnd}` : ''}

ESTABLISHED CANON:
${context.canonSummary || '(No canon entries yet)'}

Identify any statements in the new text that contradict established canon.
Ignore stylistic differences — flag only factual conflicts.
Respond in JSON: { "hasContradictions": true|false, "flags": [{ "description": "...", "severity": "minor|major|critical", "relatedFacts": ["..."] }] }`

  const completion = await openrouter.chat.completions.create({
    model: LORE_MASTER_MODEL,
    max_tokens: MAX_TOKENS,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: `New text to scan:\n\n${newText}` },
    ],
    response_format: { type: 'json_object' },
  })

  logUsage('scan', LORE_MASTER_MODEL, completion.usage)

  const raw = completion.choices[0]?.message?.content ?? '{}'
  try {
    const parsed = JSON.parse(raw) as Partial<ContradictionScanResult>
    return {
      hasContradictions: parsed.hasContradictions ?? false,
      flags: parsed.flags ?? [],
    }
  } catch {
    return { hasContradictions: false, flags: [] }
  }
}

// ── Extract mode: pull new lore out of a chapter into proposed canon entries ──

export interface ExtractedLoreEntry {
  entryType: 'fact' | 'event' | 'location' | 'rule' | 'character_fact'
  title: string
  content: string
  confidence: 'high' | 'medium' | 'low'
}

export interface LoreExtractionResult {
  entries: ExtractedLoreEntry[]
}

const EXTRACT_ENTRY_TYPES = new Set(['fact', 'event', 'location', 'rule', 'character_fact'])

export async function extractLore(
  context: LoreMasterContext,
  chapterText: string,
): Promise<LoreExtractionResult> {
  const systemPrompt = `You are the Lore Master for the fictional universe "${context.worldTitle}".
Extract NEW lore from a chapter so it can be added to the shared world canon.

${context.theBeginning ? `THE BEGINNING: ${context.theBeginning}` : ''}
${context.theEnd ? `THE END: ${context.theEnd}` : ''}

ALREADY ESTABLISHED CANON (do not repeat facts already listed here):
${context.canonSummary || '(No canon entries yet)'}

Rules:
- Only extract facts a new reader would rely on for continuity: named characters and their roles/traits, named places, factions/organisations, magic or technology rules, and major events with their timing.
- Skip prose style, isolated scenery, and anything already covered by the established canon.
- Each entry: entryType is one of "fact" | "event" | "location" | "rule" | "character_fact".
- title is short (max ~60 chars). content is 1-3 sentences of plain fact.
- If the chapter establishes nothing new, return an empty array. Prefer fewer, higher-quality entries (0-8).
Respond in JSON: { "entries": [{ "entryType": "...", "title": "...", "content": "...", "confidence": "high|medium|low" }] }`

  const completion = await openrouter.chat.completions.create({
    model: LORE_MASTER_MODEL,
    max_tokens: MAX_EXTRACT_TOKENS,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: `Chapter text to extract from:\n\n${chapterText}` },
    ],
    response_format: { type: 'json_object' },
  })

  logUsage('extract', LORE_MASTER_MODEL, completion.usage)

  const raw = completion.choices[0]?.message?.content ?? '{}'
  try {
    const parsed = JSON.parse(raw) as Partial<LoreExtractionResult>
    const entries = (parsed.entries ?? [])
      .filter((e): e is ExtractedLoreEntry => !!e && EXTRACT_ENTRY_TYPES.has(String(e.entryType)) && !!e.title && !!e.content)
      .map((e) => ({
        entryType: e.entryType,
        title: String(e.title).slice(0, 120),
        content: String(e.content).slice(0, 600),
        confidence: (e.confidence === 'high' || e.confidence === 'low' ? e.confidence : 'medium') as ExtractedLoreEntry['confidence'],
      }))
    return { entries }
  } catch {
    return { entries: [] }
  }
}

// ── Build a canon summary string from entry objects ───────────────────────────

export function buildCanonSummary(
  entries: Array<{ entryType: string; title: string; content: string; status: string }>,
  maxEntries = 40,
): string {
  const active = entries.filter((e) => e.status === 'canon' || e.status === 'proposed')
  const truncated = active.slice(0, maxEntries)
  return truncated
    .map((e) => `[${e.entryType.toUpperCase()}] ${e.title}: ${e.content}`)
    .join('\n')
}
