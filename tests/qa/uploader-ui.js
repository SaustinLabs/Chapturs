// Drive the editor's Upload tab (AdvancedUploader) with .docx and .txt fixtures, capture network + UI.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright-core');
const WORK = 'cmxwq6cm800016q4nudrafbhy';
const FIX = path.join(process.env.HOME, '.hermes/cache/scratch/chapturs-qa/fixtures');
const SHOTS = path.join(process.env.HOME, '.hermes/cache/scratch/chapturs-qa/shots');

(async () => {
  const v = await (await fetch('http://172.29.144.1:9223/json/version')).json();
  const browser = await chromium.connectOverCDP(v.webSocketDebuggerUrl.replace('127.0.0.1:9222', '172.29.144.1:9223'));
  const ctx = browser.contexts()[0];
  const p = await ctx.newPage();
  const reqs = [];
  p.on('response', async r => {
    if (/\/api\/works\/[^/]+\/sections|parse-document/.test(r.url())) {
      let b = ''; try { b = (await r.text()).slice(0, 200); } catch {}
      reqs.push({ method: r.request().method(), url: r.url(), status: r.status(), body: b });
    }
  });
  const logs = [];
  p.on('console', m => { if (['error', 'warning'].includes(m.type())) logs.push(m.text().slice(0, 200)); });
  await p.goto(`https://chapturs.com/creator/editor?workId=${WORK}`, { waitUntil: 'domcontentloaded', timeout: 45000 });
  await p.waitForTimeout(2500);
  // click Upload tab
  await p.locator('button:has-text("Upload a document")').first().click();
  await p.waitForTimeout(1000);
  console.log('after tab:', (await p.evaluate(() => document.body.innerText.replace(/\s+/g, ' '))).slice(0, 500));
  // upload docx
  const input = p.locator('input[type=file]').first();
  await input.setInputFiles({ name: 'chapters.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: fs.readFileSync(path.join(FIX, 'chapters.docx')) });
  await p.waitForTimeout(6000);
  await p.screenshot({ path: path.join(SHOTS, 'uploader-after-docx.png') });
  console.log('after docx UI:', (await p.evaluate(() => document.body.innerText.replace(/\s+/g, ' '))).slice(0, 900));
  console.log('REQS after docx:', JSON.stringify(reqs, null, 1).slice(0, 2000));
  // upload pdf
  reqs.length = 0;
  const input2 = p.locator('input[type=file]').first();
  await input2.setInputFiles({ name: 'chapters.pdf', mimeType: 'application/pdf', buffer: fs.readFileSync(path.join(FIX, 'chapters.pdf')) });
  await p.waitForTimeout(6000);
  console.log('after pdf UI:', (await p.evaluate(() => document.body.innerText.replace(/\s+/g, ' '))).slice(0, 900));
  console.log('REQS after pdf:', JSON.stringify(reqs, null, 1).slice(0, 2000));
  await p.screenshot({ path: path.join(SHOTS, 'uploader-after-pdf.png') });
  console.log('LOGS', logs.slice(0, 15));
  await p.close();
  await browser.close();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
