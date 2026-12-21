# Chapturs — Entity Relationship Diagrams

Generated from the **live Supabase Postgres database** (pg_catalog introspection, read-only),
not from `prisma/schema.prisma`. Last regenerated: 2026-12-21 (after the normalization pass below).
Database: `qogwxlvuznejnzhechoi` · pooler `aws-1-us-east-2.pooler.supabase.com:5432` · region us-east-2.

## Open this first

**`chapturs-erd.html`** — self-contained interactive explorer (no internet needed).
Tabs for the overview + 10 domain sheets. Search box highlights tables; click a table to
light up every FK it participates in; wheel = zoom, drag = pan.

Standalone files (same content, no JS):

| File | What it is |
|---|---|
| `overview-keys.svg` | all 92 tables, key columns only (PK/FK/UQ) — the readable "whole schema at once" map |
| `overview-full.svg` | all 92 tables, every column (982 rows) — big, use zoom |
| `sheets/*.svg` | one sheet per logical domain, full columns, with grey dashed boxes for referenced tables that belong to another domain |
| `chapturs-schema.dbml` | DBML (paste into dbdiagram.io) — columns, types, defaults, 154 FKs incl. composite refs |
| `chapturs-schema.mmd` | Mermaid `erDiagram` (renders on GitHub) |
| `tools/` | the generator scripts (introspect.sh, prep.py, build.py, sheets.py, make_html.py) |
| `SCHEMA-AUDIT.md` | first audit (all logical FKs, orphans, naming, indexes) |
| `proposed-fk-constraints.sql` | proposed FK SQL from that audit (kept as reference) |
| `NORMALIZATION-AUDIT.md` | 3NF audit: workId/sectionId pairs, payouts, username copies, ORM impact |
| `NORMALIZATION-MIGRATION.sql` | the normalization DDL that was applied (kept as reference) |

## What changed in the 2026-12-21 normalization pass (applied to prod, commit 89c885c)

Schema is now governed by `prisma/schema.prisma` + `prisma db push` (the deploy pipeline runs
`npx prisma db push --skip-generate --accept-data-loss`), so every structural change below is
modelled in the Prisma schema. Two CHECK constraints are raw SQL (Prisma ignores CHECKs — verified
that `migrate diff` stays empty with them present):

* **10 composite foreign keys** `(workId, sectionId) → sections(workId, id)` (or `(workId, chapterId)`
  for the fan tables): `section_versions`, `quality_assessments`, `quality_assessment_queue`,
  `quality_assessment_history`, `translations`, `translation_suggestions`, `edit_suggestions`,
  `fan_translations`, `fan_audiobooks` + `payouts (authorId, earningsId) → author_earnings(authorId, id)`.
  New unique indexes `sections(workId, id)` and `author_earnings(authorId, id)` back them.
* **2 dead columns dropped**: `SectionEditSuggestion.workId` (0 rows, never read) and
  `chapter_reactions.workId` (commented "for analytics" but nothing queried it).
* **`translation_suggestions.translationId` split**: new `fanTranslationId` → `fan_translations.id`
  (the 2 existing rows moved there); `translationId` now only → `translations.id`. Both routes
  fixed: `/api/fan-translations/[id]/suggest` writes `fanTranslationId`; `/api/translations/suggestions`
  POST now loads the parent `translations` row and fills every NOT NULL column (it could never
  insert before).
* **16 new plain FKs**: `translator_profiles.userId→users` (the original find), `translations.translatorId`,
  `translation_suggestions.userId/reviewedBy`, `edit_suggestions.userId/reviewedBy`,
  `quality_assessments.reviewedBy`, `quality_assessment_history.assessmentId/changedBy`,
  `content_validations.reviewedBy`, `ad_impressions.sectionId`, `ad_placements.sectionId`.
  Total FK constraints 137 → **154**; columns 983 → **982** (net −2 dropped, +1 added).
* **2 XOR CHECK constraints** on `content_validations` and `content_moderation_queue`:
  `num_nonnulls("workId","sectionId") = 1` (work-level OR section-level, never both/neither).
* **1 orphan row removed** from `quality_assessment_queue` (referenced a deleted work/section).
* **App-level guards** added for the two nullable pairs that can't be composite-FKed in Prisma:
  `/api/reading-progress` POST rejects a sectionId that doesn't belong to workId; `/api/ads/impression`
  rejects a chapterId that doesn't belong to workId.
* Code updated for the composite relations (`FanTranslation.work/.chapter` → `.section` + `.section.work`)
  in `lib/translators.ts`, `contributor/board`, `contributor/[username]`.

Verification: `prisma validate` OK, `prisma generate` OK, `tsc --noEmit` clean, deploy db push
applied the diff, `prisma migrate diff` against prod = empty, `pm2` restarted, `/` and API return 200.

## How the lines are drawn (why nothing overlaps)

Every diagram is a grid of table boxes. Edges are routed only through the empty channels
between rows and columns (orthogonal polylines, never through a box):

* every vertical run in a column channel gets its own track `x` (interval colouring);
* every horizontal run in a row gap gets its own track `y` (interval colouring);
* every edge endpoint gets its own port slot on its table side (per channel).

`build.py` **verifies** every candidate layout before emitting it and rejects any with a
collinear overlap or a line through a box (the verify() counters printed at build time are
0 / 0 for every file here). Perpendicular crossings still exist and the layout is optimised
(force layout + seed/gap-strategy search) to keep them low. Domain sheets have 1–75 crossings;
the overview has ~1,350–1,470 (154 edges — denser than the pre-normalization 137).

## Schema numbers (live DB, 2026-12-21 after normalization)

* **92 tables** in `public` (plus Prisma's `_prisma_migrations`, not drawn)
* **982 columns**, 726 of them NOT NULL
* **154 FOREIGN KEY constraints** — 124 `ON DELETE CASCADE`, 26 `SET NULL`, 2 `RESTRICT`, 2 `NO ACTION`;
  10 of them composite (2 columns each)
* **92 primary keys** (one per table; all `id text` — cuid strings, not UUID/sequences)
* **45 unique indexes** (non-PK, non-partial; includes the two new composite-FK targets)
* **0 tables with RLS enabled**; 0 views, 0 triggers, 0 sequences, 0 functions, 0 RLS policies
* 2 CHECK constraints (the XOR pair above)
* column types: `text` 605, `timestamp(3)` 174, `int4` 92, `float8` 64, `bool` 46, `jsonb` 1

### Hub tables (by incoming FK constraints)

| table | referenced by |
|---|---|
| `users` | 56 FKs |
| `works` | 32 FKs |
| `sections` | 22 FKs (incl. the 9 composite section-pair FKs) |
| `authors` | 10 FKs |
| `living_worlds` | 6 FKs |

### Things a DB person will notice

* **12 tables still have no FK relationship at all** (neither in nor out): `assessment_feedback`,
  `assessment_prompt_templates`, `block_comments`, `community_links`, `images`, `level_tiers`,
  `llm_usage_logs`, `premium_revenue_pools`, `site_settings`, `stripe_event_logs`,
  `translation_votes`, `validation_rules`. (Was 19 before the normalization pass; still
  application-level only.)
* **`SectionEditSuggestion`** is the only PascalCase table name (Prisma model without `@@map`);
  `section_versions.suggestionId → SectionEditSuggestion.id` is its only real FK.
* **`_AdCampaignToAdPlacement`** is Prisma's implicit many-to-many join table
  (`ad_campaigns` ↔ `ad_placements`), columns `A text`, `B text`, both FKs CASCADE.
* **Self-reference**: `comments.parentId → comments.id` (threaded comments), CASCADE.
* **Pairs with two FKs to the same parent** (role pairs, plus plain+composite pairs):
  `SectionEditSuggestion→users` (proposedBy/reviewedBy), `payouts→users` (requestedBy/processedBy),
  `payouts→author_earnings` (plain + composite), `creator_recommendations→users`,
  `author_recommendations→works`, `character_relationships→character_profiles`,
  `content_similarity→works`, `edit_suggestions→users` (userId/reviewedBy),
  `translation_suggestions→users` (userId/reviewedBy).
* Largest tables: `quality_assessments` 29 cols, `character_profiles` 23, `works` 22,
  `users` 21, `comments` 21.
* Everything is text-driven: IDs are `text`, most "JSON" payloads are stored in `text`
  columns (only `points_ledger.metadata` is `jsonb`).
* **Still open**: nullable section pairs (`ad_impressions`, `ad_placements`, `reading_history`,
  `reading_sessions`) can't have Prisma-modelled composite FKs (mixed arity is unsupported) —
  app guards added instead; the rest of the first-audit FK list (proposed-fk-constraints.sql)
  is not yet applied; RLS still off; `block_comments` table is still around (deprecated).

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
