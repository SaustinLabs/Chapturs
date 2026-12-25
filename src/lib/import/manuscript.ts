/**
 * Manuscript splitting + HTML→text helpers shared by the paste/upload importer
 * (/api/works/[id]/import) and the URL importer (/api/works/[id]/import/url).
 */

export interface ImportChapter {
  title: string
  content: string
}

export function countWords(text: string): number {
  const trimmed = text.trim()
  if (!trimmed) return 0
  return trimmed.split(/\s+/).length
}

const HEADING_RE = new RegExp(
  '^\\s*(chapter|ch\\.?|part|section|book)\\s+' +
  '(\\d{1,4}|[ivxlcdm]+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty)' +
  '\\b(.*)$',
  'i'
)
const NUMBERED_HEADING_RE = /^\s*(\d{1,3})[.)]\s+(.+)$/
// Named front/back-matter sections commonly used as chapter breaks
const SPECIAL_HEADING_RE = /^\s*(prologue|epilogue|interlude|afterword|preface|prelude|introduction|author'?s note)(\s*[:—–-]\s*.*)?$/i
// "Chapter Alpha: First Wind" — a named (non-numbered) chapter heading; kept
// narrow (short, Title-case, no sentence punctuation) to avoid splitting prose
const NAMED_CHAPTER_RE = /^[Cc][Hh][Aa][Pp][Tt][Ee][Rr]\s+[A-Z0-9][^.!?]{0,50}$/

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
export function splitManuscript(text: string): ImportChapter[] {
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
export function splitWithPattern(text: string, pattern: string): ImportChapter[] {
  let re: RegExp
  try {
    re = new RegExp(pattern, 'gmi')
  } catch {
    throw new Error('Invalid split pattern')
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

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', mdash: '—', ndash: '–',
  hellip: '…', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', copy: '©', reg: '®', trade: '™',
}

export function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      try { return String.fromCodePoint(parseInt(hex, 16)) } catch { return '' }
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      try { return String.fromCodePoint(parseInt(dec, 10)) } catch { return '' }
    })
    .replace(/&([a-z]+);/gi, (m, name) => NAMED_ENTITIES[String(name).toLowerCase()] ?? m)
}

/** Strip HTML to plain text while keeping paragraph breaks (for URL imports). */
export function htmlToPlainText(html: string): string {
  let s = html
  // Drop non-content elements outright
  s = s.replace(/<(script|style|noscript|svg|head|nav|footer)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
  // Paragraph-ish block ends → blank line; line breaks → newline
  s = s.replace(/<\s*(br)\s*\/?>/gi, '\n')
  s = s.replace(/<\/\s*(p|div|section|article|li|h[1-6]|blockquote|tr)\s*>/gi, '\n\n')
  s = s.replace(/<\s*(h[1-6])[^>]*>/gi, '\n\n')
  // Remaining tags
  s = s.replace(/<[^>]+>/g, '')
  s = decodeHtmlEntities(s)
  // Normalise whitespace: trim lines, collapse blank runs
  s = s
    .split('\n')
    .map((line) => line.replace(/[ \t\u00a0]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  return s
}
