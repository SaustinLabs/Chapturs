# Chapturs — Entity Relationship Diagrams

Generated from the **live Supabase Postgres database** (pg_catalog introspection, read-only),
not from `prisma/schema.prisma`. Last regenerated: 2026-12-21, after **normalization pass 2**
(commit c89629f). Database: `qogwxlvuznejnzhechoi` · pooler `aws-1-us-east-2.pooler.supabase.com:5432` · us-east-2.

## Open this first

**`chapturs-erd.html`** — self-contained interactive explorer (no internet needed).
Tabs for the overview + 10 domain sheets. Search box highlights tables; click a table to
light up every FK it participates in; wheel = zoom, drag = pan.

| File | What it is |
|---|---|
| `overview-keys.svg` | all 91 tables, key columns only (PK/FK/UQ) — the readable "whole schema at once" map |
| `overview-full.svg` | all 91 tables, every column (968 rows) |
| `sheets/*.svg` | one sheet per logical domain, full columns; grey dashed boxes = referenced tables owned by another domain |
| `chapturs-schema.dbml` | DBML (dbdiagram.io) — types, defaults, 177 FKs incl. composite refs |
| `chapturs-schema.mmd` | Mermaid `erDiagram` (renders on GitHub) |
| `tools/` | generator scripts (introspect.sh, prep.py, build.py, sheets.py, make_html.py) |
| `SCHEMA-AUDIT.md` | first audit (logical FKs, orphans, naming, indexes) |
| `proposed-fk-constraints.sql` | FK proposal SQL (kept as reference — applied except obsolete rows) |
| `NORMALIZATION-AUDIT.md` | 3NF audit: workId/sectionId pairs, payouts, username copies, ORM impact |
| `NORMALIZATION-MIGRATION.sql` | normalization DDL (kept as reference) |
| `FIXES-APPLIED.md` | what changed in pass 1 + pass 2 and suggested next steps |
| `PRUNE-REVIEW.md` | row-count + code-usage evidence for every consolidate/drop candidate (translations, suggestions, profiles, gamification, ads, living worlds) |

## Change log — normalization pass 1 (commit 89c885c)

* 10 composite FKs `(workId, sectionId) → sections(workId, id)` (fan tables use `(workId, chapterId)`)
  + `payouts (authorId, earningsId) → author_earnings(authorId, id)`; new unique indexes
  `sections(workId, id)` and `author_earnings(authorId, id)`.
* dropped dead columns `SectionEditSuggestion.workId`, `chapter_reactions.workId`.
* split `translation_suggestions.translationId` into `translationId → translations.id` + new
  `fanTranslationId → fan_translations.id` (2 live rows moved); fixed `POST /api/translations/suggestions`
  (could never insert — required NOT NULL columns were missing).
* 16 new plain FKs incl. `translator_profiles.userId → users`.
* 2 XOR CHECKs (`content_validations`, `content_moderation_queue`): `num_nonnulls("workId","sectionId") = 1`.
* deleted 1 orphan `quality_assessment_queue` row; added reading-progress / ad-impression pair guards.

## Change log — normalization pass 2 (commit c89629f, applied + deployed)

* **`edit_suggestions.username` column dropped** — it was a copy of `users.username`. APIs now derive
  `username` from the new `author` relation (`/api/edit-suggestions` GET/POST, `/api/creator/suggestions/queue`),
  so the UI keeps working unchanged. `users.username` itself is untouched.
* **`block_comments` table dropped** — deprecated, 0 rows, no code used it (its username copy went with it).
* **all remaining proposed FK constraints applied** (+25 FKs): `translation_votes` (2), `assessment_feedback` (3),
  `images` (2), `image_submissions`, `content_reports.reviewedBy`, `contests.createdBy`, `community_links.createdBy`,
  `site_settings.updatedBy`, `work_collaborators.invitedBy`, `creator_profiles.featuredWorkId`, `works.promotedWorkId`,
  `works.officialAudiobookId`, `sections.defaultAudiobookId`, `canon_characters.firstAppearanceWorkId/firstAppearanceSectionId`,
  `recommendation_feedback/search_analytics/user_signals.sessionId → reading_sessions`,
  plus `content_moderation_queue.assignedTo → users` (was never in the proposal).
* **nullable pass**: `ad_impressions.sectionId` and `reading_history.sectionId` are now `NOT NULL` (data was
  119/119 and 7/7 populated) and got **composite FKs** `(workId, sectionId) → sections(workId, id)` — 12 composite FKs total.
  `ad_placements` and `reading_sessions` stay nullable by design (work-level rows valid); both keep plain FKs,
  and `reading-progress`, `reading-sessions`, `ads/impression` routes reject mismatched work/section pairs.
* **index pass**: 62 new indexes — every FK column now has a leading index (**remaining unindexed FK columns: 0**);
  dropped the 3 duplicate plain indexes (`translator_profiles.userId`, `ad_placement_metrics.placementId`,
  `default_ad_configs.workId`) and the old `ad_impressions.workId` index (replaced by `(workId, sectionId)`).
  Index count 299 → 361.
* **bug fixes found while in there**:
  - `PATCH /api/edit-suggestions` included `work` on EditSuggestion (no such relation → runtime crash). Removed.
  - `trackReadingProgress()` did findFirst+create on `reading_history` keyed only by (userId, workId, sectionId);
    moving to another section of the same work violated the `(userId, workId)` unique → now an upsert.
  - `SignalTracker.trackReadingSession()` never wrote a `reading_sessions` row (only UserSignals) — now inserts
    the session (start/end, duration, wordsRead, scrollDepth, readingSpeed, interactions, deviceType, referrer).
  - `ads/impression` now requires `chapterId` (sectionId is NOT NULL after the nullable pass).

Verification of pass 2: prisma validate/generate OK, `tsc --noEmit` clean, deploy db push applied,
`prisma migrate diff` against prod = empty, 177 FKs (12 composite), 2 CHECKs still present, 361 indexes,
0 duplicate indexes, `block_comments` gone, `edit_suggestions.username` gone, `users.username` present,
home + API 200.

## Review-response notes (Gemini review, 2026-12-21)

* "composite FK references sections(workId) which is not unique" — false against the live DB:
  each is `(workId, sectionId) -> sections(workId, id)` (two columns), backed by UNIQUE index
  `sections_workId_id_key (workId, id)`; all 12 composite FKs are `convalidated = true`.
  No table has two FK constraints with the same name (PG enforces per-table uniqueness anyway).
  The `ADD ... <name>` + `DROP CONSTRAINT <old_name>` pairs in the draft SQL are a drop of the old
  plain workId/sectionId FKs plus one add of the composite — not duplicates.
* "payouts bad FK to author_earnings(authorId)" — it targets `(authorId, id)`, not `authorId`;
  `payouts_authorId_fkey -> authors` is the author identity FK and the composite locks the
  earnings row to its owner. Both validated.
* "reading_history/ad_impressions sectionId NOT NULL" — intentional; 119/119 and 7/7 rows already
  had values, so zero data change was needed.
* "cross-world FKs (canon_entries, canon_characters, lore_contradiction_flags)" — real gap, now
  guarded in code: `verifySourcesInWorld()` in `src/lib/living-world/canon-repository.ts` rejects
  any source work/section/canon entry that belongs to a different living world (all 3 tables empty
  today), returned as 400 by the canon + contradictions routes.
* "remaining workId+sectionId pairs are still 3NF violations" — they are locked (12 composite FKs
  listed above); `workId` stays only where it is a real query key and is now composite-constrained.
  Dropping it is a denormalization-perf tradeoff, not a correctness gap. `payouts.authorId` same.
* "tables to consolidate/drop" — see PRUNE-REVIEW.md (row counts + code usage, no drops done).

## How the lines are drawn (why nothing overlaps)

Table boxes on a grid; edges travel only through the empty channels between rows/columns (orthogonal,
never through a box). Each vertical run in a column channel gets its own x track (interval colouring),
each horizontal run in a row gap its own y track, each endpoint its own port slot per channel.
`build.py` verifies every candidate and rejects any with a collinear overlap or a box penetration
(0 / 0 on all files here). Perpendicular crossings are minimised by force layout + seed/strategy search:
domain sheets 4–100 crossings, overview ~1,890 (177 FKs).

## Schema numbers (live DB, 2026-12-21 after pass 2)

* **91 tables** in `public` (plus `_prisma_migrations`, not drawn)
* **968 columns**, 716 NOT NULL
* **177 FK constraints** — 129 CASCADE, 39 SET NULL, 7 NO ACTION, 2 RESTRICT; **12 composite (2-column)**
* **91 primary keys** (one per table; all `id text` cuid strings)
* **45 unique indexes**; **361 indexes total**; **0 unindexed FK columns**
* **2 CHECK constraints** (the XOR pair); **0 tables with RLS**; 0 views/triggers/sequences/functions
* column types: `text` 595, `timestamp(3)` 172, `int4` 91, `float8` 64, `bool` 45, `jsonb` 1

### Hub tables (by incoming FK constraints)

| table | referenced by |
|---|---|
| `users` | 67 FKs |
| `works` | 36 FKs |
| `sections` | 23 FKs (incl. the composite pair FKs) |
| `authors` | 10 FKs |
| `living_worlds` | 6 FKs |

### Things a DB person will notice

* **6 tables still have no FK relationship at all**: `assessment_prompt_templates`, `level_tiers`,
  `llm_usage_logs`, `premium_revenue_pools`, `stripe_event_logs`, `validation_rules`.
* **`SectionEditSuggestion`** is the only PascalCase table name (Prisma model without `@@map`).
* **`_AdCampaignToAdPlacement`** = Prisma implicit M2M (`ad_campaigns` ↔ `ad_placements`, columns `A`,`B`).
* **Self-references**: `comments.parentId → comments.id`; `works.promotedWorkId → works.id`.
* **Two FKs to the same parent** (role pairs / plain+composite pairs): `SectionEditSuggestion→users`,
  `payouts→users`, `payouts→author_earnings`, `creator_recommendations→users`, `author_recommendations→works`,
  `character_relationships→character_profiles`, `content_similarity→works`, `edit_suggestions→users`,
  `translation_suggestions→users`, `content_reports→users`, `image_submissions→users`, `images→users`,
  `work_collaborators→users`.
* Largest tables: `quality_assessments` 29, `character_profiles` 23, `works` 22, `users` 21, `comments` 21.
* Text-driven: IDs are text cuid, most "JSON" stored as text (only `points_ledger.metadata` is jsonb).
* **Still open / next**: nullable pairs left by design (`ad_placements.sectionId`, `reading_sessions.sectionId`;
  `content_validations`/`content_moderation_queue` use the XOR CHECK instead of a composite FK);
  `blockId`/`sentenceId` are editor-content anchors (no table); polymorphic `targetId`/`sourceId` columns;
  RLS is off by choice for now; `chapterId` naming on fan tables vs `sectionId` elsewhere.

## Regenerating

```bash
ssh root@104.168.117.163 'bash -s' < tools/introspect.sh > ~/.hermes/cache/scratch/db_live.json
cd ~/.hermes/cache/scratch/erd
python3 prep.py && python3 build.py full && python3 build.py keys \
  && python3 sheets.py && python3 make_html.py
```
