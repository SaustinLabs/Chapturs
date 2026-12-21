// Supported translation target languages
export const SUPPORTED_LANGUAGES = ['es', 'fr', 'de', 'ja', 'zh', 'pt', 'ko', 'it', 'ru', 'ar']

const LANG_NAMES: Record<string, string> = {
  es: 'Spanish',
  fr: 'French',
  de: 'German',
  ja: 'Japanese',
  zh: 'Chinese (Simplified)',
  pt: 'Portuguese',
  ko: 'Korean',
  it: 'Italian',
  ru: 'Russian',
  ar: 'Arabic',
}

// Short-lived process-level cache to avoid redundant LLM calls within a single deploy
const memCache = new Map<string, string>()

async function callTranslationLLM(systemPrompt: string, userContent: string): Promise<string> {
  const apiKey = process.env.OPENROUTER_API_KEY
  if (!apiKey) throw new Error('OPENROUTER_API_KEY not set')

  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://chapturs.com',
      'X-Title': 'Chapturs',
    },
    body: JSON.stringify({
      model: process.env.LLM_TRANSLATION_MODEL ?? 'meta-llama/llama-3.3-70b-instruct',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userContent },
      ],
      max_tokens: 8192,
      // Translation models that "think" (deepseek-v4.1-flash etc.) burn thousands of
      // tokens reasoning per chunk: 25s+ per request, and can end with empty content.
      // Turn reasoning off for translation — same output, sub-second responses.
      reasoning: { enabled: false },
    }),
  })

  if (!response.ok) {
    throw new Error(`OpenRouter translation error: ${response.status}`)
  }

  const data = await response.json()
  return data.choices?.[0]?.message?.content?.trim() ?? ''
}

/**
 * Translate a single text string to a target language on demand.
 * Returns the original text unchanged if targetLang is 'en' or text is empty.
 */
export async function translateOnDemand(text: string, targetLang: string): Promise<string> {
  if (!text.trim() || targetLang === 'en') return text

  const memKey = `${targetLang}:${text}`
  if (memCache.has(memKey)) return memCache.get(memKey)!

  const langName = LANG_NAMES[targetLang] ?? targetLang
  const translated = await callTranslationLLM(
    `You are a literary translator. Translate the following text into ${langName}. Preserve the tone, style, and formatting. Return only the translation — no commentary, no quotes, no explanations.`,
    text
  )

  if (!translated) throw new Error('Translation LLM returned empty text')
  memCache.set(memKey, translated)
  return translated
}

/**
 * Translate a batch of text strings in one LLM call (more efficient for multi-block content).
 * Non-text entries (empty strings) are passed through unchanged.
 * Returns an array of the same length as the input.
 */
export async function translateBatch(texts: string[], targetLang: string): Promise<string[]> {
  if (targetLang === 'en' || !texts.length) return texts

  // Only send non-empty strings to the LLM
  const toTranslate: Array<{ index: number; text: string }> = []
  texts.forEach((t, i) => {
    if (t.trim()) toTranslate.push({ index: i, text: t })
  })

  if (!toTranslate.length) return texts

  const langName = LANG_NAMES[targetLang] ?? targetLang
  const inputJson = JSON.stringify(toTranslate.map((t) => t.text))

  const raw = await callTranslationLLM(
    `You are a literary translator. Translate each string in the following JSON array into ${langName}. Preserve the tone, style, and formatting for each entry. Return ONLY a valid JSON array of the same length with translated strings — no commentary, no markdown, no extra text.`,
    inputJson
  )

  let translated: string[]
  try {
    // Strip any accidental markdown fences before parsing
    const cleaned = raw.replace(/^```json?\s*/i, '').replace(/```\s*$/, '').trim()
    translated = JSON.parse(cleaned)
    if (!Array.isArray(translated) || translated.length !== toTranslate.length) {
      throw new Error('Unexpected response shape')
    }
  } catch (err) {
    // Batch JSON can get truncated/malformed on long inputs. Don't silently return the
    // ORIGINAL text (that used to store English as a "Spanish translation") — retry each
    // string individually with the plain single-string call instead.
    console.warn('translateBatch: batch response unparsable, retrying entry-by-entry', err)
    const fallback = [...texts]
    for (const { index, text } of toTranslate) {
      fallback[index] = await translateOnDemand(text, targetLang)
    }
    return fallback
  }

  const result = [...texts]
  toTranslate.forEach(({ index }, i) => {
    result[index] = translated[i] ?? texts[index]
  })

  // Populate mem-cache for individual entries
  toTranslate.forEach(({ text }, i) => {
    memCache.set(`${targetLang}:${text}`, translated[i] ?? text)
  })

  return result
}

const CHUNK_SIZE = 50

// A single chapter block is often one giant string (16k+ chars in the Jane Eyre test
// chapters). Sending that through the JSON-array batch with max_tokens 4096 produced a
// truncated JSON array, the parse failed, and the old fallback persisted the original
// English as the translation (title was short so it translated fine -> "only the chapter
// title changes"). Split long strings on whitespace/sentence boundaries and translate
// each piece with the plain single-string call, then glue them back losslessly.
const MAX_TEXT_CHARS_PER_CALL = 2800

function splitIntoChunks(text: string, maxChars = MAX_TEXT_CHARS_PER_CALL): string[] {
  if (text.length <= maxChars) return [text]
  const segments = text.split(/(\s+)/).filter((s) => s.length > 0)
  const chunks: string[] = []
  let cur = ''
  let lastSentenceBreak = -1

  const flush = () => {
    if (!cur) return
    if (lastSentenceBreak > Math.floor(maxChars * 0.3) && lastSentenceBreak < cur.length) {
      chunks.push(cur.slice(0, lastSentenceBreak))
      cur = cur.slice(lastSentenceBreak)
      lastSentenceBreak = -1
    } else {
      chunks.push(cur)
      cur = ''
      lastSentenceBreak = -1
    }
  }

  for (const seg of segments) {
    if (cur.length + seg.length > maxChars && cur.length > 0) flush()
    if (seg.length > maxChars) {
      // degenerate token (no whitespace) — hard split
      let rest = seg
      while (rest.length > maxChars) {
        if (cur) { chunks.push(cur); cur = '' }
        chunks.push(rest.slice(0, maxChars))
        rest = rest.slice(maxChars)
      }
      cur += rest
      lastSentenceBreak = -1
      continue
    }
    cur += seg
    if (/[.!?…]["'’”)\]」』]*$/.test(seg.trimEnd())) lastSentenceBreak = cur.length
  }
  if (cur) chunks.push(cur)
  return chunks.length ? chunks : [text]
}

export async function translateLongText(text: string, targetLang: string): Promise<string> {
  if (!text.trim() || targetLang === 'en') return text
  const chunks = splitIntoChunks(text)
  if (chunks.length === 1) return translateOnDemand(text, targetLang)

  // Chunks are independent — translate them concurrently (reasoning is disabled so each call
  // is fast; a 16k-char chapter is ~6 chunks -> a few seconds instead of ~40s serial, which
  // also keeps under the reader page's 60s fetch timeout). Order is preserved.
  const out = await Promise.all(chunks.map(async (chunk) => {
    if (!chunk.trim()) return chunk
    const t = await translateOnDemand(chunk, targetLang)
    if (!t || !t.trim()) throw new Error('Translation returned empty text')
    return t
  }))
  return out.join('')
}

/**
 * Translate a large array of text strings. Long entries are split into paragraph/sentence
 * sized pieces (see splitIntoChunks) so no single LLM call can be truncated; short entries
 * are still batched. Returns an array of the same length as the input.
 */
export async function translateBatchChunked(texts: string[], targetLang: string): Promise<string[]> {
  if (targetLang === 'en' || !texts.length) return texts

  const result: string[] = []
  let batch: string[] = []

  const flush = async () => {
    if (!batch.length) return
    const translated = await translateBatch(batch, targetLang)
    result.push(...translated)
    batch = []
  }

  for (let i = 0; i < texts.length; i++) {
    const t = texts[i]
    if (t.length > MAX_TEXT_CHARS_PER_CALL) {
      await flush()
      result.push(await translateLongText(t, targetLang))
      continue
    }
    batch.push(t)
    if (batch.length >= CHUNK_SIZE || batch.reduce((n, s) => n + s.length, 0) > MAX_TEXT_CHARS_PER_CALL * 2) {
      await flush()
    }
  }
  await flush()
  return result
}

/**
 * Stub — previously pre-generated and cached description translations.
 * That model was removed (task #84). Descriptions are now translated on-demand
 * when a reader requests a non-English view. This is a no-op kept for import
 * compatibility until callers can be cleaned up.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function persistDescriptionTranslations(_workId: string, _description: string): Promise<void> {
  // no-op
}
