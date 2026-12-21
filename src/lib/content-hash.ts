import { createHash } from 'crypto'

/**
 * Extract readable plain text from any Chapturs section content shape:
 * - JSON string of block array (possibly double-encoded)
 * - JSON string of { blocks: [...] }
 * - plain text / HTML
 * - already-parsed objects/arrays
 */
export function extractPlainText(content: unknown): string {
  let value: any = content
  for (let i = 0; i < 4 && typeof value === 'string'; i++) {
    const trimmed = value.trim()
    if (!(trimmed.startsWith('[') || trimmed.startsWith('{'))) break
    try {
      value = JSON.parse(trimmed)
    } catch {
      break
    }
  }

  const chunks: string[] = []
  const walk = (node: any) => {
    if (node == null) return
    if (typeof node === 'string') {
      chunks.push(node)
      return
    }
    if (Array.isArray(node)) {
      node.forEach(walk)
      return
    }
    if (typeof node === 'object') {
      if (typeof node.text === 'string') chunks.push(node.text)
      else if (node.content !== undefined) walk(node.content)
      else if (node.blocks !== undefined) walk(node.blocks)
    }
  }
  walk(value)

  const text = chunks.join(' ')
  return text
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * SHA-256 of normalised plain text for cross-work duplicate detection.
 * Returns null for content too short to be meaningfully compared.
 */
export function computeContentHash(content: unknown, minChars = 120): string | null {
  const text = extractPlainText(content).toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim()
  if (text.length < minChars) return null
  return createHash('sha256').update(text).digest('hex')
}
