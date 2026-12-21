#!/usr/bin/env python3
"""Build one ERD sheet per domain (full columns + grey ghost boxes for referenced
tables outside the domain). Reuses build.py's router/renderer."""
import importlib, json, os, sys
sys.path.insert(0, '/home/smccrary/.hermes/cache/scratch/erd')
import build as B

OUT = '/home/smccrary/.hermes/cache/scratch/erd/sheets'
os.makedirs(OUT, exist_ok=True)

FULL_TABLES, FULL_COLS, FULL_EDGES = B.TABLES, B.COLS, B.EDGES
FULL_DOM = B.DOMAIN_OF
META = {}

for d, members in B.DOMAINS.items():
    members = list(members)
    mset = set(members)
    # ghosts = tables this domain's FKs point at (outgoing references only)
    ghosts = sorted({e['dst'] for e in FULL_EDGES if e['src'] in mset and e['dst'] not in mset})
    subset = members + ghosts
    sset = set(subset)
    edges = [e for e in FULL_EDGES if e['src'] in mset and e['dst'] in sset]
    cols = {t: (FULL_COLS[t] if t in mset else [c for c in FULL_COLS[t] if c['pk']]) for t in subset}
    dom = {t: (d if t in mset else 'External') for t in subset}
    # patch module view
    B.TABLES = subset
    B.COLS = cols
    B.EDGES = edges
    B.N = len(subset)
    B.DOMAIN_OF = dom
    B.DCOLOR = dict(B.DCOLOR); B.DCOLOR['External'] = '#94a3b8'
    B.DOMAINS = {d: members}
    B.DOMAIN_NAMES = [d]

    best = None
    for gm in ('mid', 'target', 'source'):
        for sd in range(1, 9):
            r = B.build('full', seed=sd, gap_mode=gm)
            st = B.verify(r)
            assert st['collinear_overlaps'] == 0 and st['box_penetrations'] == 0, (d, sd, gm, st)
            if best is None or st['crossings'] < best[0]:
                best = (st['crossings'], gm, sd, r, st)
    key, gm, sd, res, st = best
    leg = [(f'{d} ({len(members)} tables, {sum(len(FULL_COLS[t]) for t in members)} cols)', B.DCOLOR[d]),
           (f'external refs ({len(ghosts)})', '#94a3b8')]
    title = f'Chapturs ERD — {d}'
    subtitle = (f'{len(members)} tables · {len(edges)} FK constraints (incl. {sum(1 for e in edges if e["src"] in set(ghosts) or e["dst"] in set(ghosts))} boundary) · '
                f'grey dashed = table owned by another domain')
    svg = B.render_svg(res, 'full', title=title, subtitle=subtitle, legend=leg, ghost=ghosts)
    slug = d.lower().replace(' & ', '-').replace(' ', '-')
    open(f'{OUT}/{slug}.svg', 'w').write(svg)
    META[slug] = {'domain': d, 'tables': len(members), 'ghosts': ghosts,
                  'crossings': key, 'dims': [round(res['G']['total_w']), round(res['G']['total_h'])],
                  'cols': sum(len(FULL_COLS[t]) for t in members)}
    print(f'{d:28s} tables={len(members):2d} ghosts={len(ghosts):2d} edges={len(edges):2d} crossings={key:3d} dims={META[slug]["dims"]}')
json.dump(META, open(f'{OUT}/meta.json', 'w'), indent=1)
