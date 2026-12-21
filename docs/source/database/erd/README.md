# Chapturs — Entity Relationship Diagrams

Generated from the **live Supabase Postgres database** (pg_catalog introspection, read-only),
not from `prisma/schema.prisma`. Date: 2026-12-21.
Database: `qogwxlvuznejnzhechoi` · pooler `aws-1-us-east-2.pooler.supabase.com:5432` · region us-east-2.

## Open this first

**`chapturs-erd.html`** — self-contained interactive explorer (no internet needed, ~800 KB).
Tabs for the overview + 10 domain sheets. Search box highlights tables; click a table to
light up every FK it participates in; wheel = zoom, drag = pan.

Standalone files (same content, no JS):

| File | What it is |
|---|---|
| `overview-keys.svg` | all 92 tables, key columns only (PK/FK/UQ) — the readable "whole schema at once" map |
| `overview-full.svg` | all 92 tables, every column (983 rows) — big, use zoom |
| `sheets/*.svg` | one sheet per logical domain, full columns, with grey dashed boxes for referenced tables that belong to another domain |
| `chapturs-schema.dbml` | DBML (paste into dbdiagram.io) — columns, types, defaults, FKs |
| `chapturs-schema.mmd` | Mermaid `erDiagram` (renders on GitHub) |
| `tools/` | the generator scripts (introspect.sh, prep.py, build.py, sheets.py, make_html.py) |
| `SCHEMA-AUDIT.md` | audit of the live schema: logical FKs with no constraint, orphans, naming anomalies, missing FK indexes |
| `proposed-fk-constraints.sql` | 51 proposed FK constraints (NOT VALID + validate) — NOT applied |
| `NORMALIZATION-AUDIT.md` | 3NF audit of workId+sectionId / chapterId pairs, payouts, username copies: what to drop, what to lock with composite FKs, what is intentional, ORM impact |
| `NORMALIZATION-MIGRATION.sql` | composite FKs on sections(workId,id), XOR checks, 2 column drops — dry-run verified, NOT applied |

## How the lines are drawn (why nothing overlaps)

Every diagram is a grid of table boxes. Edges are routed only through the empty channels
between rows and columns (orthogonal polylines, never through a box):

* every vertical run in a column channel gets its own track `x` (interval colouring);
* every horizontal run in a row gap gets its own track `y` (interval colouring);
* every edge endpoint gets its own port slot on its table side (per channel).

`build.py` **verifies** every candidate layout before emitting it and rejects any with a
collinear overlap or a line through a box (the verify() counters printed at build time are
0 / 0 for every file here). Perpendicular crossings still exist — that's unavoidable in a
137-FK schema — and the layout is optimised (force layout + seed/gap-strategy search) to
keep them low. Domain sheets have 1–77 crossings; the big overview has ~1,060.

## Schema numbers (live DB)

* **92 tables** in `public` (plus Prisma's `_prisma_migrations`, not drawn)
* **983 columns**, 728 of them NOT NULL
* **137 FOREIGN KEY constraints** — 117 `ON DELETE CASCADE`, 18 `SET NULL`, 2 `RESTRICT`
* **92 primary keys** (one per table; all `id text` — cuid strings, not UUID/sequences)
* **45 unique indexes** (non-PK, non-partial)
* **0 tables with RLS enabled** (no row-level security policies in prod)
* column types: `text` 606, `timestamp(3)` 174, `int4` 92, `float8` 64, `bool` 46, `jsonb` 1

### Hub tables (by incoming FKs)

| table | referenced by |
|---|---|
| `users` | 48 FKs |
| `works` | 36 FKs |
| `sections` | 14 FKs |
| `authors` | 10 FKs |
| `living_worlds` | 6 FKs |

### Things a DB person will notice

* **19 tables have no FK relationship at all** (neither in nor out): `assessment_feedback`,
  `assessment_prompt_templates`, `block_comments`, `community_links`, `edit_suggestions`,
  `images`, `level_tiers`, `llm_usage_logs`, `premium_revenue_pools`,
  `quality_assessment_history`, `quality_assessment_queue`, `quality_assessments`,
  `site_settings`, `stripe_event_logs`, `translation_suggestions`, `translation_votes`,
  `translations`, `translator_profiles`, `validation_rules`.
  Their relationship columns (e.g. `quality_assessments.workId`, `images.uploadedBy`,
  `translations.workId`) are **not** enforced FKs — they're application-level only.
* **`SectionEditSuggestion`** is the only PascalCase table name (Prisma model without `@@map`);
  `section_versions.suggestionId → SectionEditSuggestion.id` is a real FK pointing at it.
* **`_AdCampaignToAdPlacement`** is Prisma's implicit many-to-many join table
  (`ad_campaigns` ↔ `ad_placements`), columns `A text`, `B text`, both FKs CASCADE.
* **Self-reference**: `comments.parentId → comments.id` (threaded comments), CASCADE.
* **6 pairs have two FKs to the same parent**:
  `SectionEditSuggestion→users` (proposedById / reviewedById),
  `payouts→users` (requestedById / processedById),
  `creator_recommendations→users`, `author_recommendations→works`,
  `character_relationships→character_profiles`, `content_similarity→works`.
* Largest tables: `quality_assessments` 29 cols, `character_profiles` 23, `works` 22,
  `users` 21, `comments` 21.
* Everything is text-driven: IDs are `text`, most "JSON" payloads are stored in `text`
  columns (only one `jsonb` column in the whole schema).
* `_prisma_migrations` is the only table excluded from the drawings. The rest of the schema is
  plain: 0 views, 0 materialized views, 0 triggers, 0 sequences, 0 functions, 0 RLS policies.
  **299 indexes total** (92 PK + 45 unique + 162 plain).

## Regenerating

```bash
# 1. introspect live DB (runs on the VPS where /opt/chapturs/.env has DIRECT_URL)
ssh root@104.168.117.163 'bash -s' < tools/introspect.sh > ~/.hermes/cache/scratch/db_live.json
# 2. prep + layout + render
cd ~/.hermes/cache/scratch/erd         # scripts expect this working dir (paths are relative to it)
python3 prep.py && python3 build.py full && python3 build.py keys \
  && python3 sheets.py && python3 make_html.py
```

`build.py` tries 3 routing strategies × 12 layout seeds per diagram and keeps the one with the
fewest crossings that still passes the overlap check, so a run takes ~50 s.
