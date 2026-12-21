"""Chapturs ERD generator — stage 1: data prep + clustering."""
import json, math, re, random
from collections import defaultdict

SCRATCH = '/home/smccrary/.hermes/cache/scratch'
live = json.load(open(f'{SCRATCH}/db_live.json'))

# ---- tables & columns -------------------------------------------------
EXCLUDE = {'_prisma_migrations'}
tables = sorted([t['name'] for t in live['tables'] if t['name'] not in EXCLUDE])
tidx = {t: i for i, t in enumerate(tables)}

def clean_type(t):
    reps = [
        (r'character varying\((\d+)\)', r'varchar(\1)'),
        (r'character varying', 'varchar'),
        (r'timestamp\((\d)\) without time zone', r'timestamp(\1)'),
        (r'timestamp without time zone', 'timestamp'),
        (r'timestamp\((\d)\) with time zone', r'timestamptz(\1)'),
        (r'timestamp with time zone', 'timestamptz'),
        (r'double precision', 'float8'),
        (r'^integer$', 'int4'),
        (r'^bigint$', 'int8'),
        (r'^boolean$', 'bool'),
        (r'^real$', 'float4'),
    ]
    for a, b in reps:
        t = re.sub(a, b, t)
    return t

cols = defaultdict(list)
for c in live['columns']:
    if c['tbl'] in EXCLUDE:
        continue
    cols[c['tbl']].append({'name': c['col'], 'type': clean_type(c['type']), 'notnull': c['notnull'], 'default': c.get('default') or ''})

pks = {}
for c in live['constraints']:
    if c['type'] == 'p':
        pks[c['tbl']] = set(c['cols'])
uq = defaultdict(set)
for c in live['constraints']:
    if c['type'] == 'u':
        uq[c['tbl']].update(c['cols'])
for u in live['uniqidx']:
    if u['pred'] is None and u['cols']:
        uq[u['tbl']].update(u['cols'])

edges = []
for c in live['constraints']:
    if c['type'] != 'f':
        continue
    edges.append({'name': c['name'], 'src': c['tbl'], 'cols': c['cols'], 'dst': c['reftbl'], 'dstcols': c['refcols'], 'ondelete': c['ondelete']})
edges.sort(key=lambda e: (e['src'], e['cols'][0]))

fk_cols = defaultdict(dict)   # tbl -> col -> edge index
for i, e in enumerate(edges):
    if len(e['cols']) == 1 and len(e['dstcols']) == 1:
        fk_cols[e['src']][e['cols'][0]] = i

for t in tables:
    for c in cols[t]:
        c['pk'] = c['name'] in pks.get(t, set())
        c['uq'] = c['name'] in uq.get(t, set()) and not c['pk']
        c['fk'] = fk_cols[t].get(c['name'])

# ---- clustering: greedy modularity ------------------------------------
adj = defaultdict(set)
for e in edges:
    a, b = e['src'], e['dst']
    adj[a].add(b); adj[b].add(a)
deg = {n: len(adj[n]) for n in tables}
m = sum(deg.values()) / 2 or 1

def greedy_modularity():
    members = {n: {n} for n in tables}
    dsum = {n: float(deg[n]) for n in tables}
    m2 = 2.0 * m

    while True:
        # community-level link weights, recomputed from edges
        cw = defaultdict(float)
        cidx = {n: k for k, s in members.items() for n in s}
        for e in edges:
            a, b = e['src'], e['dst']
            if a == b: continue
            ca = cidx[a]; cb = cidx[b]
            if ca != cb:
                cw[frozenset((ca, cb))] += 1.0
        best = None; bestg = 0.0
        for pair, w in cw.items():
            ca, cb = tuple(pair)
            g = w / m - (dsum[ca] * dsum[cb]) / (m2 * m)
            if g > bestg:
                bestg = g; best = (ca, cb)
        if not best: break
        ca, cb = best
        members[ca] |= members[cb]
        dsum[ca] += dsum[cb]
        del members[cb]; del dsum[cb]
    return {n: k for k, s in members.items() for n in s}, members

comm, members = greedy_modularity()
clusters = sorted(members.values(), key=lambda s: -len(s))
print("clusters:", len(clusters))
for c in clusters:
    ms = sorted(c, key=lambda t: -deg[t])
    print(f"  [{len(c)}] " + ", ".join(ms))
json.dump({'tables': tables, 'cols': cols, 'edges': edges,
           'clusters': [sorted(c) for c in clusters]},
          open(f'{SCRATCH}/erd/prep.json', 'w'))
print("tables", len(tables), "cols", sum(len(v) for v in cols.values()), "edges", len(edges))
