/**
 * Import pipeline unit tests (pure functions, no DB / no network).
 *   npx tsx --test tests/integration/import.test.ts
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { splitManuscript, splitWithPattern, htmlToPlainText, decodeHtmlEntities } from '../../src/lib/import/manuscript'
import { fetchUrlImport, ImportSourceError } from '../../src/lib/import/urlSource'

test('splitManuscript detects Chapter headings and preserves front matter', () => {
  const text = [
    'Title: My Story',
    'by Someone',
    '',
    'Chapter 1: The Beginning',
    'It was a dark night.',
    '',
    'CHAPTER II. The Middle',
    'Things happened.',
    '',
    'Chapter 3 - End',
    'The end.',
  ].join('\n')
  const chapters = splitManuscript(text)
  assert.equal(chapters.length, 4)
  assert.equal(chapters[0].title, 'Front Matter')
  assert.match(chapters[0].content, /Title: My Story/)
  assert.equal(chapters[1].title, 'Chapter 1: The Beginning')
  assert.equal(chapters[1].content, 'It was a dark night.')
  assert.equal(chapters[2].title, 'CHAPTER II. The Middle')
  assert.equal(chapters[3].title, 'Chapter 3 - End')
})

test('splitManuscript falls back to a single chapter when no headings exist', () => {
  const chapters = splitManuscript('just a short story without headings')
  assert.equal(chapters.length, 1)
  assert.equal(chapters[0].title, 'Imported Chapter')
})

test('splitWithPattern uses capture group as title and tolerates no heading', () => {
  const text = '### One\nfirst body\n### Two\nsecond body'
  const chapters = splitWithPattern(text, '^###\\s+(.+)$')
  assert.equal(chapters.length, 2)
  assert.equal(chapters[0].title, 'One')
  assert.equal(chapters[0].content, 'first body')
  assert.equal(chapters[1].title, 'Two')
  assert.equal(chapters[1].content, 'second body')
  assert.equal(splitWithPattern('no matches', '^###').length, 0)
})

test('htmlToPlainText strips chrome, keeps paragraphs, decodes entities', () => {
  const html = `<!doctype html><html><head><title>T</title><style>p{color:red}</style></head>
    <body><nav>menu</nav><h1>Chapter 1</h1><p>Hello&nbsp;<b>world</b> &amp; friends &#8217;quoted&#8217;</p>
    <script>alert('x')</script><p>Second paragraph.</p></body></html>`
  const text = htmlToPlainText(html)
  assert.ok(!/alert/.test(text), 'script removed')
  assert.ok(!/color:red/.test(text), 'style removed')
  assert.ok(!/menu/.test(text), 'nav removed')
  assert.match(text, /Hello world & friends ’quoted’/)
  assert.match(text, /Second paragraph\./)
  assert.equal(decodeHtmlEntities('&#x27;&lt;&gt;&quot;'), '\'<>"')
})

test('fetchUrlImport rejects non-http schemes and private/internal hosts (SSRF guard)', async () => {
  const cases = [
    'file:///etc/passwd',
    'ftp://example.com/x.txt',
    'http://localhost:3000/api/health',
    'http://127.0.0.1/x',
    'http://10.0.0.5/secret',
    'http://192.168.1.1/',
    'http://169.254.169.254/latest/meta-data/',
    'http://user:pass@example.com/x.txt',
    'not a url at all',
  ]
  for (const url of cases) {
    await assert.rejects(
      () => fetchUrlImport(url),
      (err: any) => err instanceof ImportSourceError && err.status === 400,
      `expected rejection for ${url}`
    )
  }
})
