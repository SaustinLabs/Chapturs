// Chapter-import fixture runner against prod (work = QA-TEST Import Bench).
// Runs crafted inputs through POST /api/works/:id/import and records how the text was split.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright-core');

const WORK_ID = process.env.QA_WORK_ID;
const OUT = process.env.QA_OUT || path.join(process.env.HOME, '.hermes/cache/scratch/chapturs-qa/import-results.json');

const CASES = [
  { name: 'clean-chapters', text: 'Chapter 1\nThe first chapter begins here.\n\nChapter 2\nThe second chapter continues.' },
  { name: 'chapter-titles', text: 'Chapter 1: The Beginning\nIt was a dark night.\n\nChapter 2: The Middle\nThings happened.' },
  { name: 'word-numbers', text: 'Chapter One\nFirst body.\n\nChapter Two\nSecond body.\n\nChapter Three\nThird body.' },
  { name: 'ch-dot-abbrev', text: 'Ch. 1\nBody one.\n\nCh. 2\nBody two.' },
  { name: 'all-caps-words', text: 'CHAPTER ONE\nBody one.\n\nCHAPTER TWO\nBody two.' },
  { name: 'no-headings', text: 'Just a plain chunk of text with no chapter markers at all. It should become one chapter.' },
  { name: 'intro-before-first', text: 'This is an author preface before the chapters.\n\nChapter 1\nChapter one body.\n\nChapter 2\nChapter two body.' },
  { name: 'section-part', text: 'Section 1\nSection one body.\n\nPart 2\nPart two body.' },
  { name: 'lowercase-chapter', text: 'chapter 1\nlower one.\n\nchapter 2\nlower two.' },
  { name: 'empty-string', text: '' },
  { name: 'whitespace-only', text: '   \n\n\t  ' },
  { name: 'crlf-unicode-emoji', text: 'Chapter 1\r\nHello 世界 — “quoted” text 🚀\r\n\r\nChapter 2\r\nSecond 章 body 😀' },
  { name: 'trailing-empty-chapter', text: 'Chapter 1\nBody one.\n\nChapter 2\n' },
  { name: 'numbered-only', text: '1. First chapter body.\n\n2. Second chapter body.' },
  { name: 'roman', text: 'Chapter I\nRoman one.\n\nChapter II\nRoman two.' },
  { name: 'huge-40k', text: ('Chapter 1\n' + 'lorem ipsum dolor sit amet '.repeat(300) + '\n\nChapter 2\n' + 'consectetur adipiscing elit '.repeat(300) + '\n').repeat(2) },
  { name: 'custom-splitPattern', text: '---SCENE---\nScene A\n---SCENE---\nScene B', splitPattern: '^---SCENE---$' },
  { name: 'bad-regex', text: 'Chapter 1\nBody', splitPattern: '(unclosed[' },
];

(async () => {
  if (!WORK_ID) throw new Error('QA_WORK_ID missing');
  const v = await (await fetch('http://172.29.144.1:9223/json/version')).json();
  const browser = await chromium.connectOverCDP(v.webSocketDebuggerUrl.replace('127.0.0.1:9222', '172.29.144.1:9223'));
  const page = browser.contexts()[0].pages().find(p => p.url().includes('chapturs')) || browser.contexts()[0].pages()[0];
  const results = [];

  for (const c of CASES) {
    const res = await page.evaluate(async ({ WORK_ID, c }) => {
      const list = async () => (await (await fetch(`/api/works/${WORK_ID}/sections?t=${Date.now()}_${Math.random()}`, {cache:'no-store'})).json()).sections || [];
      const before = await list();
      const seen = new Set(before.map(s => s.id));
      const body = { text: c.text };
      if (c.splitPattern) body.splitPattern = c.splitPattern;
      const r = await fetch(`/api/works/${WORK_ID}/import`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
      });
      const raw = await r.text();
      let parsed; try { parsed = JSON.parse(raw); } catch { parsed = raw; }
      const after = await list();
      const created = after.filter(s => !seen.has(s.id));
      const details = [];
      for (const s of created) {
        const d = await (await fetch(`/api/works/${WORK_ID}/sections/${s.id}?t=${Date.now()}`, {cache:'no-store'})).json();
        const sec = d.section || d.data?.section || d;
        let content = sec.content;
        let text = '';
        try {
          const arr = typeof content === 'string' ? JSON.parse(content) : content;
          text = (arr || []).map(b => b?.data?.text || '').join(' ');
        } catch { text = String(content || '').slice(0, 200); }
        details.push({ id: s.id, title: sec.title ?? s.title, chapterNumber: sec.chapterNumber ?? s.chapterNumber, status: sec.status ?? s.status, contentType: typeof sec.content, textHead: text.replace(/\s+/g, ' ').slice(0, 120), textLen: text.length });
      }
      return { status: r.status, body: typeof parsed === 'string' ? parsed.slice(0, 400) : parsed, createdCount: created.length, details, totalSections: after.length };
    }, { WORK_ID, c });
    results.push({ name: c.name, inputLen: c.text.length, ...res });
    console.log(`${c.name}: HTTP ${res.status} created=${res.createdCount} total=${res.totalSections} ${res.status >= 400 ? JSON.stringify(res.body).slice(0, 200) : ''}`);
    for (const d of res.details) console.log(`    #${d.chapterNumber} "${d.title}" len=${d.textLen} head=${JSON.stringify(d.textHead)}`);
  }
  fs.writeFileSync(OUT, JSON.stringify(results, null, 1));
  await browser.close();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
