// Reader-side translation UI test: open chapter, open language menu, pick Spanish, observe behavior.
const { chromium } = require('playwright-core');
const WORK = 'cmxwq6cm800016q4nudrafbhy';
const CHAP = process.env.QA_CHAP || 'cmxwqeay100566q4nbk13o8v0'; // proper blocks-wrapped chapter
const OUT = '/home/smccrary/.hermes/cache/scratch/chapturs-qa/shots';
(async () => {
  const v = await (await fetch('http://172.29.144.1:9223/json/version')).json();
  const browser = await chromium.connectOverCDP(v.webSocketDebuggerUrl.replace('127.0.0.1:9222', '172.29.144.1:9223'));
  const ctx = browser.contexts()[0];
  const p = await ctx.newPage();
  const logs = [];
  const reqs = [];
  p.on('console', m => { if (['error', 'warning'].includes(m.type())) logs.push(m.type() + ': ' + m.text().slice(0, 300)); });
  p.on('response', async r => { if (/\/content\?lang=|translations|suggest/.test(r.url())) { let b=''; try{ b=(await r.text()).slice(0,200);}catch{} reqs.push({url: r.url(), status: r.status(), body: b}); } });
  const url = `https://chapturs.com/story/${WORK}/chapter/${CHAP}`;
  const resp = await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
  await p.waitForTimeout(2500);
  console.log('load', resp.status(), 'final', p.url());
  console.log('before-lang button title:', await p.locator('button[title^="Language:"]').first().getAttribute('title').catch(() => 'none'));
  console.log('body head:', (await p.evaluate(() => document.body.innerText.replace(/\s+/g, ' '))).slice(0, 300));
  await p.locator('button[title^="Language:"]').first().click();
  await p.waitForTimeout(800);
  const menuText = await p.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').slice(0, 1200));
  console.log('after-menu-open:', menuText.slice(0, 700));
  await p.screenshot({ path: `${OUT}/lang-menu-open.png` });
  // try clicking Spanish
  const spanish = p.locator('button:has-text("Spanish"), [role="menuitem"]:has-text("Spanish"), button:has-text("Español")').first();
  if (await spanish.count()) {
    await spanish.click();
    await p.waitForTimeout(8000);
    console.log('after-select-Spanish button title:', await p.locator('button[title^="Language:"]').first().getAttribute('title').catch(() => 'none'));
    console.log('body after:', (await p.evaluate(() => document.body.innerText.replace(/\s+/g, ' '))).slice(0, 500));
    await p.screenshot({ path: `${OUT}/lang-spanish-selected.png` });
  } else {
    console.log('no Spanish button found in menu');
  }
  console.log('REQS:', JSON.stringify(reqs, null, 1));
  console.log('LOGS:', logs.slice(0, 12));
  await p.close();
  await browser.close();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
