// Chapturs QA collector — attaches to the Windows Chrome QA profile over CDP (via the
// local relay on the Windows host) and crawls routes, capturing console/network/screenshot
// evidence into a JSON report.
//
// Usage: node tests/qa/crawl.js <report.json> <route-prefix> <route> [<route>...]
//   route can be a path ("/story/123") or path with explicit label "label=/story/123"
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright-core');

const BASE = process.env.QA_BASE || 'https://chapturs.com';
const RELAY = process.env.QA_RELAY || 'http://172.29.144.1:9223';
const SHOTS = process.env.QA_SHOTS || path.join(process.env.HOME, '.hermes/cache/scratch/chapturs-qa/shots');
const NAV_TIMEOUT = 45000;
const SETTLE_MS = parseInt(process.env.QA_SETTLE_MS || '2500', 10);

async function connect() {
  const v = await (await fetch(RELAY + '/json/version')).json();
  const ws = v.webSocketDebuggerUrl.replace('127.0.0.1:9222', new URL(RELAY).host);
  const browser = await chromium.connectOverCDP(ws);
  const ctx = browser.contexts()[0];
  return { browser, ctx };
}

(async () => {
  const args = process.argv.slice(2);
  const reportPath = args[0];
  const prefix = args[1] || 'p';
  const routes = args.slice(2);
  fs.mkdirSync(SHOTS, { recursive: true });
  let report = { base: BASE, startedAt: new Date().toISOString(), entries: [] };
  if (fs.existsSync(reportPath)) {
    try { report = JSON.parse(fs.readFileSync(reportPath, 'utf8')); } catch (e) {}
  }

  const { browser, ctx } = await connect();
  let i = 0;
  for (const spec of routes) {
    let label = `${prefix}${++i}`, rpath = spec;
    const eq = spec.indexOf('=');
    if (eq > 0 && !spec.startsWith('/')) { label = spec.slice(0, eq); rpath = spec.slice(eq + 1); }
    const url = rpath.startsWith('http') ? rpath : BASE + rpath;
    const page = await ctx.newPage();
    const entry = { label, route: rpath, url, startedAt: new Date().toISOString() };
    const consoleMsgs = [], pageErrors = [], failedReqs = [], badResponses = [];
    page.on('console', m => { if (['error', 'warning'].includes(m.type())) consoleMsgs.push({ type: m.type(), text: m.text().slice(0, 600), loc: m.location() }); });
    page.on('pageerror', e => pageErrors.push(String(e.message || e).slice(0, 600)));
    page.on('requestfailed', r => failedReqs.push({ url: r.url().slice(0, 300), method: r.method(), err: (r.failure() && r.failure().errorText) || '' }));
    page.on('response', r => { if (r.status() >= 400) badResponses.push({ url: r.url().slice(0, 300), status: r.status(), method: r.request().method() }); });
    try {
      const resp = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: NAV_TIMEOUT });
      entry.status = resp ? resp.status() : null;
      await page.waitForTimeout(SETTLE_MS);
      entry.finalUrl = page.url();
      entry.title = await page.title();
      entry.doc = await page.evaluate(() => {
        const t = document.body ? document.body.innerText : '';
        const h1 = [...document.querySelectorAll('h1')].map(e => e.innerText.trim()).filter(Boolean).slice(0, 3);
        return {
          textLen: t.length,
          textHead: t.replace(/\s+/g, ' ').slice(0, 400),
          h1,
          hasSignIn: /sign in|log in/i.test(t),
          hasSignOut: /sign out/i.test(t),
          numLinks: document.querySelectorAll('a').length,
          numButtons: document.querySelectorAll('button').length,
          numInputs: document.querySelectorAll('input,textarea,select').length,
          imagesMissingAlt: document.querySelectorAll('img:not([alt])').length,
          brokenImgs: [...document.querySelectorAll('img')].filter(i => i.complete && i.naturalWidth === 0 && i.src).length,
        };
      });
      const shot = path.join(SHOTS, `${label}-${rpath.replace(/[^a-z0-9]+/gi, '_').slice(0, 60)}.png`);
      await page.screenshot({ path: shot, fullPage: false });
      entry.screenshot = shot;
    } catch (e) {
      entry.error = String(e.message || e).slice(0, 500);
      try { entry.screenshot = path.join(SHOTS, `${label}-err.png`); await page.screenshot({ path: entry.screenshot }); } catch (_) {}
    }
    entry.console = consoleMsgs.slice(0, 25);
    entry.pageErrors = pageErrors.slice(0, 10);
    entry.failedRequests = failedReqs.slice(0, 15);
    entry.badResponses = badResponses.slice(0, 20);
    report.entries.push(entry);
    console.log(`${label} ${entry.status || 'ERR'} ${rpath} -> ${entry.finalUrl || ''} | console=${consoleMsgs.length} pageErr=${pageErrors.length} failed=${failedReqs.length} badResp=${badResponses.length}${entry.error ? ' | ' + entry.error : ''}`);
    await page.close();
  }
  report.finishedAt = new Date().toISOString();
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 1));
  await browser.close();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
