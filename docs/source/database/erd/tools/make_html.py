#!/usr/bin/env python3
"""Bundle overview + per-domain ERD SVGs into one interactive explorer HTML."""
import json, re, sys, os
sys.path.insert(0, '/home/smccrary/.hermes/cache/scratch/erd')
BASE = '/home/smccrary/.hermes/cache/scratch/erd'
OUT = sys.argv[1] if len(sys.argv) > 1 else f'{BASE}/chapturs-erd.html'

meta = json.load(open(f'{BASE}/sheets/meta.json'))
prep = json.load(open(f'{BASE}/prep.json'))
N_TABLES = len(prep['tables'])
N_COLS = sum(len(v) for v in prep['cols'].values())
N_FKS = len(prep['edges'])
# sheets come straight from what build.py/sheets.py actually generated — never a hardcoded list
sheets = list(meta.keys())
views = []
views.append(('overview', f'Overview · all {N_TABLES} tables (key columns)', open(f'{BASE}/chapturs-erd-keys.svg').read()))
views.append(('overview-full', f'Overview · all {N_TABLES} tables (every column)', open(f'{BASE}/chapturs-erd-full.svg').read()))
for sl in sheets:
    m = meta[sl]
    views.append((sl, f'{m["domain"]} · {m["tables"]} tables', open(f'{BASE}/sheets/{sl}.svg').read()))
STATS = (f'{N_TABLES} user tables (+ <code>_prisma_migrations</code>) · {N_COLS} columns · '
         f'{N_FKS} foreign-key constraints · {N_TABLES} primary keys (one per table) · '
         f'0 tables with RLS enabled · {len(sheets)} logical domains')

def strip_xml(svg):
    svg = re.sub(r'<\?xml[^>]*\?>', '', svg)
    svg = re.sub(r'<!DOCTYPE[^>]*>', '', svg)
    return svg

tabhtml = '\n'.join(f'<button class="tab{" active" if i == 0 else ""}" data-view="{vid}">{label}</button>'
                    for i, (vid, label, _) in enumerate(views))
viewshtml = '\n'.join(
    f'<div class="view{" active" if i == 0 else ""}" id="v-{vid}"><div class="inner">{strip_xml(svg)}</div></div>'
    for i, (vid, _, svg) in enumerate(views))

HTML = r'''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>Chapturs — Supabase ERD</title>
<style>
  :root { --ink:#0f172a; --mut:#64748b; --line:#e2e8f0; }
  * { box-sizing: border-box; }
  body { margin:0; font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif; color:var(--ink); background:#eef1f6; }
  header { padding:10px 16px 6px; background:#fff; border-bottom:1px solid var(--line); }
  header h1 { margin:0; font-size:16px; }
  header p { margin:3px 0 0; font-size:11.5px; color:var(--mut); }
  #tabs { display:flex; flex-wrap:wrap; gap:4px; padding:8px 16px; background:#fff; border-bottom:1px solid var(--line); }
  .tab { font: 12px/1.2 inherit; padding:6px 10px; border:1px solid var(--line); border-radius:999px; background:#f8fafc; color:#334155; cursor:pointer; }
  .tab:hover { background:#eef2ff; }
  .tab.active { background:#0f172a; color:#fff; border-color:#0f172a; }
  #bar { display:flex; align-items:center; gap:8px; padding:6px 16px; background:#fff; border-bottom:1px solid var(--line); }
  #search { width:260px; padding:5px 8px; font:12px inherit; border:1px solid var(--line); border-radius:6px; }
  #bar button { font:12px inherit; padding:5px 9px; border:1px solid var(--line); border-radius:6px; background:#f8fafc; cursor:pointer; }
  #hint { margin-left:auto; font-size:11px; color:var(--mut); }
  #stage { position:relative; height: calc(100vh - 132px); overflow:hidden; background:#fbfbfd; cursor:grab; }
  #stage.dragging { cursor:grabbing; }
  .view { position:absolute; inset:0; display:none; }
  .view.active { display:block; }
  .inner { position:absolute; left:0; top:0; transform-origin:0 0; }
  .inner svg { display:block; }
  /* highlight modes */
  svg.focusing .tbl { opacity:.14; transition:opacity .12s; }
  svg.focusing .tbl.near { opacity:1; }
  svg.focusing .edge { opacity:.05; }
  svg.focusing .edge.on { opacity:1; }
  svg.focusing .edge.on path:not(.hit) { stroke-width:2.3; }
  svg.searching .tbl:not(.match) { opacity:.16; }
  svg.searching .tbl.match rect.box { stroke-width:2.8; }
  svg.searching .edge { opacity:.06; }
  svg.searching .edge.on { opacity:1; }
  svg.searching .edge.on path:not(.hit) { stroke-width:2.2; }
  svg .tbl { cursor:pointer; }
</style></head>
<body>
<header>
  <h1>Chapturs — Supabase Postgres ERD <span style="font-weight:400;color:#64748b;font-size:12px">· live schema, generated 2026-12-21</span></h1>
  <p>__STATS__</p>
</header>
<div id="tabs">__TABS__</div>
<div id="bar">
  <input id="search" placeholder="search table names… e.g. works, user, ad_" autocomplete="off"/>
  <button id="zin">＋</button><button id="zout">－</button><button id="zfit">Fit</button><button id="clear">Clear selection</button>
  <span id="hint">wheel = zoom · drag = pan · click a table = highlight its foreign keys · every line is routed on its own track (no overlaps)</span>
</div>
<div id="stage">
__VIEWS__
</div>
<script>
(function(){
  const stage = document.getElementById('stage');
  const state = {};   // viewId -> {view, inner, fit, s, tx, ty}
  let active = null;

  function svgOf(id){ return document.querySelector('#v-' + id + ' svg'); }
  function ensureState(id){
    if (state[id]) return state[id];
    const view = document.getElementById('v-' + id);
    const inner = view.querySelector('.inner');
    const svg = inner.querySelector('svg');
    state[id] = {view, inner, svg, fit:true, s:1, tx:0, ty:0};
    return state[id];
  }
  function apply(id){
    const st = state[id];
    if (!st) return;
    st.inner.style.transform = `translate(${st.tx}px, ${st.ty}px) scale(${st.s})`;
  }
  function fit(id){
    const st = ensureState(id);
    const svg = st.svg;
    const W = parseFloat(svg.getAttribute('width'));
    const H = parseFloat(svg.getAttribute('height'));
    const rw = stage.clientWidth, rh = stage.clientHeight;
    const s = Math.min(rw / W, rh / H) * 0.985;
    st.s = s;
    st.tx = (rw - W * s) / 2;
    st.ty = (rh - H * s) / 2;
    st.fit = true;
    apply(id);
  }
  function show(id){
    document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === 'v-' + id));
    document.querySelectorAll('.tab').forEach(b => b.classList.toggle('active', b.dataset.view === id));
    active = id;
    ensureState(id);
    fit(id);
    runSearch(document.getElementById('search').value);
  }
  document.getElementById('tabs').addEventListener('click', e => {
    if (e.target.classList.contains('tab')) show(e.target.dataset.view);
  });

  // zoom / pan
  function zoomAt(id, factor, cx, cy){
    const st = state[id];
    const ns = Math.max(0.08, Math.min(14, st.s * factor));
    const k = ns / st.s;
    st.tx = cx - (cx - st.tx) * k;
    st.ty = cy - (cy - st.ty) * k;
    st.s = ns; st.fit = false;
    apply(id);
  }
  stage.addEventListener('wheel', e => {
    if (!active) return;
    e.preventDefault();
    const r = stage.getBoundingClientRect();
    zoomAt(active, e.deltaY < 0 ? 1.12 : 1/1.12, e.clientX - r.left, e.clientY - r.top);
  }, {passive:false});
  let drag = null;
  stage.addEventListener('mousedown', e => {
    if (e.button !== 0 || !active) return;
    drag = {x:e.clientX, y:e.clientY, tx: state[active].tx, ty: state[active].ty, moved:false};
    stage.classList.add('dragging');
  });
  window.addEventListener('mousemove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
    state[active].tx = drag.tx + dx; state[active].ty = drag.ty + dy;
    apply(active);
  });
  window.addEventListener('mouseup', e => {
    if (!drag) return;
    const wasClick = !drag.moved;
    drag = null; stage.classList.remove('dragging');
    if (wasClick && e.target.closest && e.target.closest('#stage')) handleClick(e);
  });
  document.getElementById('zin').onclick = () => active && zoomAt(active, 1.25, stage.clientWidth/2, stage.clientHeight/2);
  document.getElementById('zout').onclick = () => active && zoomAt(active, 0.8, stage.clientWidth/2, stage.clientHeight/2);
  document.getElementById('zfit').onclick = () => active && fit(active);
  document.getElementById('clear').onclick = () => clearSelection();
  window.addEventListener('resize', () => { if (active && state[active] && state[active].fit) fit(active); });

  // selection / search
  function clearSelection(){
    if (!active) return;
    const svg = svgOf(active);
    svg.classList.remove('focusing');
    svg.querySelectorAll('.near').forEach(el => el.classList.remove('near'));
    svg.querySelectorAll('.edge.on').forEach(el => el.classList.remove('on'));
    runSearch(document.getElementById('search').value);
  }
  function focusTable(id, t){
    const svg = svgOf(id);
    clearSelection();
    if (!t) return;
    svg.classList.add('focusing');
    const near = new Set([t]);
    const edges = svg.querySelectorAll('.edge');
    edges.forEach(g => {
      const s = g.dataset.src, d = g.dataset.dst;
      if (s === t || d === t){ g.classList.add('on'); near.add(s); near.add(d); }
    });
    svg.querySelectorAll('.tbl').forEach(g => { if (near.has(g.dataset.t)) g.classList.add('near'); });
    document.getElementById('hint').textContent = t + ' → ' + svg.querySelectorAll('.edge.on').length + ' FK relationship(s)';
  }
  function handleClick(e){
    const tb = e.target.closest('.tbl');
    if (tb && active){ focusTable(active, tb.dataset.t); }
    else clearSelection();
  }
  function runSearch(q){
    if (!active) return;
    const svg = svgOf(active);
    const base = svg.classList.contains('focusing');   // table focus supersedes
    svg.classList.remove('searching');
    svg.querySelectorAll('.match').forEach(el => el.classList.remove('match'));
    if (base) return;
    svg.querySelectorAll('.edge.on').forEach(el => el.classList.remove('on'));
    q = (q || '').trim().toLowerCase();
    if (!q) return;
    svg.classList.add('searching');
    const matches = new Set();
    svg.querySelectorAll('.tbl').forEach(g => {
      if ((g.dataset.t || '').toLowerCase().includes(q)){ g.classList.add('match'); matches.add(g.dataset.t); }
    });
    if (matches.size){
      svg.querySelectorAll('.edge').forEach(g => {
        if (matches.has(g.dataset.src) || matches.has(g.dataset.dst)) g.classList.add('on');
      });
    }
    document.getElementById('hint').textContent = matches.size + ' table(s) match “' + q + '” · click one to focus';
  }
  document.getElementById('search').addEventListener('input', e => {
    if (active){ const svg = svgOf(active); svg.classList.remove('focusing');
      svg.querySelectorAll('.near').forEach(el => el.classList.remove('near'));
      svg.querySelectorAll('.edge.on').forEach(el => el.classList.remove('on'));
    }
    runSearch(e.target.value);
  });

  show('overview');
})();
</script>
</body></html>
'''

html = HTML.replace('__TABS__', tabhtml).replace('__VIEWS__', viewshtml).replace('__STATS__', STATS)
open(OUT, 'w').write(html)
print('wrote', OUT, len(html), 'bytes')
