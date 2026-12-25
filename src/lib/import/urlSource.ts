/**
 * URL import sources for creator bulk import:
 *   - Google Docs (public "anyone with the link" docs, exported as plain text)
 *   - Generic public text / HTML URLs (e.g. raw.githubusercontent.com, gutenberg.org txt)
 *   - RoyalRoad (best-effort; RR sits behind Cloudflare and often 403s bots — we
 *     surface a clear error telling the writer to paste/upload instead)
 */
import { ImportChapter, splitManuscript, splitWithPattern, htmlToPlainText, decodeHtmlEntities } from '@/lib/import/manuscript'

const MAX_TEXT_BYTES = 2_000_000
const MAX_CHAPTERS = 60
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'

export type ImportSourceKind = 'gdocs' | 'royalroad' | 'text' | 'html' | 'syosetu'

export interface UrlImportResult {
  source: ImportSourceKind
  chapters: ImportChapter[]
  note?: string
}

export class ImportSourceError extends Error {
  status: number
  constructor(message: string, status = 400) {
    super(message)
    this.status = status
  }
}

function assertPublicHttpUrl(raw: string): URL {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    throw new ImportSourceError('That doesn\'t look like a valid URL.')
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new ImportSourceError('Only http(s) links can be imported.')
  }
  if (url.username || url.password) {
    throw new ImportSourceError('Links with embedded credentials are not allowed.')
  }
  const host = url.hostname.toLowerCase()
  const isPrivate =
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    /^127\./.test(host) ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
    host === '0.0.0.0' ||
    host === '[::1]' ||
    host === '::1'
  if (isPrivate) {
    throw new ImportSourceError('That address is not a public web page.')
  }
  return url
}

async function fetchText(url: string, accept: string): Promise<{ text: string; contentType: string; finalUrl: string }> {
  let res: Response
  try {
    res = await fetch(url, {
      redirect: 'follow',
      headers: {
        'User-Agent': UA,
        Accept: accept,
        'Accept-Language': 'en-US,en;q=0.9',
      },
      signal: AbortSignal.timeout(25_000),
    })
  } catch (err: any) {
    throw new ImportSourceError(`Couldn't reach that link (${err?.name === 'TimeoutError' ? 'timed out' : 'network error'}).`)
  }
  if (!res.ok) {
    if (res.status === 403 || res.status === 401) {
      throw new ImportSourceError(
        "That site refused the request (403). If it's a Google Doc, share it as “Anyone with the link can view”. If it's RoyalRoad/Wattpad, they block automated downloads — copy the text into the paste box or upload a .docx/.pdf instead.",
        400
      )
    }
    if (res.status === 404) {
      throw new ImportSourceError('That link returned 404 (not found). Check the URL.')
    }
    throw new ImportSourceError(`That link returned HTTP ${res.status}.`)
  }
  const contentType = (res.headers.get('content-type') || '').toLowerCase()
  const len = Number(res.headers.get('content-length') || 0)
  if (len && len > MAX_TEXT_BYTES) {
    throw new ImportSourceError('That file is too large to import (2 MB text limit). Split it up and import in parts.')
  }
  const buf = await res.arrayBuffer()
  if (buf.byteLength > MAX_TEXT_BYTES) {
    throw new ImportSourceError('That file is too large to import (2 MB text limit). Split it up and import in parts.')
  }
  const text = new TextDecoder('utf-8').decode(buf)
  return { text, contentType, finalUrl: res.url || url }
}

function titleFromHtml(html: string): string | undefined {
  const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1]
  const raw = h1 || html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]
  if (!raw) return undefined
  const t = decodeHtmlEntities(raw.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim()
  return t ? t.slice(0, 180) : undefined
}

function splitText(text: string, splitPattern?: string): ImportChapter[] {
  return splitPattern ? splitWithPattern(text, splitPattern) : splitManuscript(text)
}

function isGoogleLoginWall(text: string, contentType: string): boolean {
  if (!contentType.includes('html')) return false
  const head = text.slice(0, 20_000).toLowerCase()
  return head.includes('accounts.google.com') || head.includes('sign in') && head.includes('google')
}

async function importGoogleDoc(url: URL, splitPattern?: string): Promise<UrlImportResult> {
  const m = url.pathname.match(/\/document\/d\/(?:e\/)?([a-zA-Z0-9_-]{10,})/)
  if (!m) throw new ImportSourceError("That doesn't look like a Google Docs link.")
  const isPublished = /\/document\/d\/e\//.test(url.pathname)

  let text: string
  if (isPublished) {
    const { text: html } = await fetchText(url.toString(), 'text/html')
    text = htmlToPlainText(html)
  } else {
    const exportUrl = `https://docs.google.com/document/d/${m[1]}/export?format=txt`
    const res = await fetchText(exportUrl, 'text/plain')
    if (isGoogleLoginWall(res.text, res.contentType)) {
      throw new ImportSourceError(
        'Google refused the export — the doc is not public. In Google Docs: Share → General access → “Anyone with the link” (Viewer), then try again.'
      )
    }
    text = res.text
  }
  const chapters = splitText(text, splitPattern)
  if (chapters.length === 0) throw new ImportSourceError('The document was empty — nothing to import.')
  return { source: 'gdocs', chapters, note: 'Imported from Google Docs (plain text; formatting is not carried over).' }
}

/** Very small recursive-div extractor for RoyalRoad's chapter-content container. */
function extractContainer(html: string, classNeedle: string): string | null {
  const openRe = new RegExp(`<div[^>]*class="[^"]*${classNeedle}[^"]*"[^>]*>`, 'i')
  const m = openRe.exec(html)
  if (!m) return null
  const start = m.index + m[0].length
  const tagRe = /<\/?div\b[^>]*>/gi
  tagRe.lastIndex = start
  let depth = 1
  let t: RegExpExecArray | null
  while ((t = tagRe.exec(html))) {
    if (/^<\//.test(t[0])) depth--
    else if (!/\/>$/.test(t[0])) depth++
    if (depth === 0) return html.slice(start, t.index)
  }
  return null
}

async function importRoyalRoad(url: URL): Promise<UrlImportResult> {
  // Work page: /fiction/<id>/<slug> ; chapter page: /fiction/<id>/<slug>/chapter/<cid>/<slug>
  const fm = url.pathname.match(/^\/fiction\/(\d+)(?:\/([^/]+))?/)
  if (!fm) throw new ImportSourceError("That doesn't look like a RoyalRoad fiction URL.")
  const workUrl = `https://www.royalroad.com/fiction/${fm[1]}`
  let page: { text: string; contentType: string }
  try {
    page = await fetchText(workUrl, 'text/html')
  } catch (err) {
    if (err instanceof ImportSourceError) {
      throw new ImportSourceError(
        'RoyalRoad blocked the automatic download (Cloudflare). Copy the chapter text into the paste box, or upload a .docx/.pdf export, and it will import the same way.',
        400
      )
    }
    throw err
  }

  const links: Array<{ url: string; title: string }> = []
  const seen = new Set<string>()
  const linkRe = new RegExp(`href="(https://www\\.royalroad\\.com/fiction/${fm[1]}/[^"/]+/chapter/\\d+/[^"]*)"[^>]*>([\\s\\S]*?)<\\/a>`, 'gi')
  let lm: RegExpExecArray | null
  while ((lm = linkRe.exec(page.text)) && links.length < MAX_CHAPTERS) {
    const href = lm[1].split('#')[0]
    if (seen.has(href)) continue
    seen.add(href)
    const title = decodeHtmlEntities(lm[2].replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim()
    links.push({ url: href, title: title || `Chapter ${links.length + 1}` })
  }
  if (links.length === 0) {
    throw new ImportSourceError(
      'No chapter links could be read from that RoyalRoad page (Cloudflare or page layout changed). Paste or upload the text instead.'
    )
  }

  const chapters: ImportChapter[] = []
  for (const link of links) {
    try {
      const ch = await fetchText(link.url, 'text/html')
      // RR's chapter container historically: class="chapter-inner chapter-content"
      const inner = extractContainer(ch.text, 'chapter-content') || extractContainer(ch.text, 'chapter-inner')
      const text = htmlToPlainText(inner || ch.text)
      if (text.length > 20) chapters.push({ title: link.title, content: text })
    } catch {
      // skip individual chapter failures, keep going
    }
    await new Promise((r) => setTimeout(r, 250)) // be polite
  }
  if (chapters.length === 0) throw new ImportSourceError('RoyalRoad returned pages but no chapter text could be extracted.')
  return { source: 'royalroad', chapters, note: `Imported ${chapters.length} RoyalRoad chapter(s). Review drafts before publishing.` }
}

/**
 * 小説家になろう (Syosetu) import — ncode.syosetu.com works/chapters.
 * Japanese text, one work per ncode code (e.g. https://ncode.syosetu.com/n9669bk/).
 * TOC paginates via ?p=N; we walk the pager up to 4 pages / MAX_CHAPTERS.
 * Used legitimately by authors cross-posting their own Syosetu novels.
 */
function syosetuLinesToText(html: string): string {
  const blocks: string[] = []
  const pRe = /<p[^>]*>([\s\S]*?)<\/p>/gi
  let m: RegExpExecArray | null
  while ((m = pRe.exec(html))) {
    const inner = m[1].replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '')
    const line = decodeHtmlEntities(inner).replace(/\u00a0/g, ' ').trimEnd()
    blocks.push(line === '\u3000' ? '' : line)
  }
  let text = blocks.join('\n')
  if (!text.trim()) text = htmlToPlainText(html)
  return text.replace(/\n{3,}/g, '\n\n').trim()
}

async function importSyosetu(url: URL): Promise<UrlImportResult> {
  const cm = url.pathname.match(/^\/(n[a-z0-9]{4,12})\b/i)
  if (!cm) throw new ImportSourceError("That doesn't look like a Syosetu novel URL (expected ncode.syosetu.com/nXXXX/).")
  const code = cm[1].toLowerCase()
  const origin = `https://${url.hostname}`
  const indexBase = `${origin}/${code}/`

  // TOC (may be paginated via ?p=N)
  let tocHtml = ''
  let nextUrl: string | null = indexBase
  for (let page = 1; page <= 5 && nextUrl; page++) {
    const res = await fetchText(nextUrl, 'text/html')
    tocHtml += '\n' + res.text
    const nm = res.text.match(/href="([^"]*\/?p=\d+)"[^>]*class="[^"]*c-pager__item--next[^"]*"/i)
              || res.text.match(/class="[^"]*c-pager__item--next[^"]*"[^>]*href="([^"]*)"/i)
    nextUrl = nm ? new URL(nm[1], indexBase).toString() : null
  }

  const title = (tocHtml.match(/<h1[^>]*class="[^"]*p-novel__title[^"]*"[^>]*>([\s\S]*?)<\/h1>/i)?.[1] || '')
    .replace(/<[^>]+>/g, '').trim()

  const links: Array<{ url: string; title: string }> = []
  const seen = new Set<string>()
  const hrefRe = /href="([^"]+)"/g
  let hm: RegExpExecArray | null
  while ((hm = hrefRe.exec(tocHtml)) && links.length < MAX_CHAPTERS) {
    const href = hm[1]
    if (!href.startsWith('/' + code + '/')) continue
    const num = href.slice(code.length + 2).replace(/\/$/, '')
    if (!/^\d+$/.test(num) || seen.has(num)) continue
    seen.add(num)
    const tail = tocHtml.slice(hm.index, hm.index + 500)
    const gt = tail.indexOf('>')
    const closeIdx = gt >= 0 ? tail.indexOf('</a>', gt) : -1
    const linkTitle = closeIdx > gt ? decodeHtmlEntities(tail.slice(gt + 1, closeIdx).replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim() : ''
    links.push({ url: origin + href, title: linkTitle || `第${num}話` })
  }
  if (links.length === 0) {
    throw new ImportSourceError('No chapter links could be read from that Syosetu page. Make sure the URL is a novel index (…/nXXXX/).')
  }

  const chapters: ImportChapter[] = []
  for (const link of links) {
    try {
      const ch = await fetchText(link.url, 'text/html')
      const chTitle = (ch.text.match(/<h1[^>]*class="[^"]*p-novel__title[^"]*"[^>]*>([\s\S]*?)<\/h1>/i)?.[1] || '')
        .replace(/<[^>]+>/g, '').trim() || link.title
      const inner = extractContainer(ch.text, 'js-novel-text') || extractContainer(ch.text, 'p-novel__text')
      const content = inner ? syosetuLinesToText(inner) : ''
      if (content.length > 5) chapters.push({ title: chTitle, content })
    } catch {
      // skip individual chapter failures
    }
    await new Promise((r) => setTimeout(r, 250))
  }
  if (chapters.length === 0) throw new ImportSourceError('Syosetu returned pages but no chapter text could be extracted.')
  return {
    source: 'syosetu',
    chapters,
    note: `Imported ${chapters.length} Syosetu chapter(s) from ${title || code} (Japanese text). Review drafts before publishing.`,
  }
}

export async function fetchUrlImport(rawUrl: string, opts: { splitPattern?: string } = {}): Promise<UrlImportResult> {
  const url = assertPublicHttpUrl(rawUrl.trim())
  const host = url.hostname.toLowerCase()

  if (/(^|\.)syosetu\.com$/.test(host) && /^\/(n[a-z0-9]{4,12})\b/i.test(url.pathname)) {
    return importSyosetu(url)
  }

  if ((host === 'docs.google.com' || host === 'docs.googleusercontent.com') && url.pathname.includes('/document/')) {
    return importGoogleDoc(url, opts.splitPattern)
  }
  if (host === 'www.royalroad.com' || host === 'royalroad.com') {
    return importRoyalRoad(url)
  }

  // Generic URL: plain text or HTML
  const res = await fetchText(url.toString(), 'text/plain, text/html;q=0.9, */*;q=0.5')
  const looksHtml = res.contentType.includes('html') || /^\s*<(!doctype|html)/i.test(res.text.slice(0, 500))
  let text: string
  let title: string | undefined
  if (looksHtml) {
    title = titleFromHtml(res.text)
    text = htmlToPlainText(res.text)
  } else {
    text = res.text.replace(/^\uFEFF/, '')
  }
  let chapters = splitText(text, opts.splitPattern)
  if (chapters.length === 0) throw new ImportSourceError('Nothing readable was found at that link.')
  // Single unnamed blob from a text file: use the page title if we have one.
  if (chapters.length === 1 && title && chapters[0].title === 'Imported Chapter') {
    chapters = [{ ...chapters[0], title }]
  }
  return {
    source: looksHtml ? 'html' : 'text',
    chapters: chapters.slice(0, MAX_CHAPTERS),
    ...(chapters.length > MAX_CHAPTERS ? { note: `Only the first ${MAX_CHAPTERS} chapters were imported.` } : {}),
  }
}
