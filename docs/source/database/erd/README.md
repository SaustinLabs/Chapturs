# Chapturs — Entity Relationship Diagrams

Generated from the **live Supabase Postgres database** (pg_catalog introspection, read-only),
not from `prisma/schema.prisma`. Last regenerated: 2026-12-21, after **dead-table prune pass 4**
(commit 1a32440). Database: `qogwxlvuznejnzhechoi` · pooler `aws-1-us-east-2.pooler.supabase.com:5432` · us-east-2.

## Open this first

**`chapturs-erd.html`** — self-contained interactive explorer (no internet needed).
Tabs for the overview + 10 domain sheets. Search box highlights tables; click a table to
light up every FK it participates in; wheel = zoom, drag = pan.

| File | What it is |
|---|---|
| `overview-keys.svg` | all 78 tables, key columns only (PK/FK/UQ) — the readable "whole schema at once" map |
| `overview-full.svg` | all 78 tables, every column (870 rows) |
| `sheets/*.svg` | one sheet per logical domain, full columns; grey dashed boxes = referenced tables owned by another domain |
| `chapturs-schema.dbml` | DBML (dbdiagram.io) — types, defaults, 156 FKs incl. composite refs |
| `chapturs-schema.mmd` | Mermaid `erDiagram` (renders on GitHub) |
| `tools/` | generator scripts (introspect.sh, prep.py, build.py, sheets.py, make_html.py) |
| `SCHEMA-AUDIT.md` | first audit (logical FKs, orphans, naming, indexes) |
| `proposed-fk-constraints.sql` | FK proposal SQL (kept as reference — applied except obsolete rows) |
| `NORMALIZATION-AUDIT.md` | 3NF audit: workId/sectionId pairs, payouts, username copies, ORM impact |
| `NORMALIZATION-MIGRATION.sql` | normalization DDL reference draft (superseded — see its header) |
| `FIXES-APPLIED.md` | what changed in pass 1 + pass 2 and suggested next steps |
| `PRUNE-REVIEW.md` | row-count + code-usage evidence for every consolidate/drop candidate |

## Change log — dead-table prune pass 4 (commit 1a32440, applied + deployed)

8 zero-row tables with no runtime code references were dropped from `prisma/schema.prisma`
(+ their inverse relations on users/works/sections/quality_assessments/reading_sessions):

* `recommendation_cache` — never written or read (the recommendation engine uses `user_signals` etc.)
* `recommendation_feedback` — same
* `search_analytics` — no route writes it
* `ab_test_groups` — only the method name `getRecommendationsWithABTest` remains; no DB use
* `assessment_feedback` — no producer (only a TS type name mentioned it)
* `assessment_prompt_templates` — no references at all
* `quality_assessment_history` — no producer/writer (this was one of the 12 composite FKs → 11 now)
* `premium_revenue_pools` — no references at all

Deliberately kept because code reads them even with 0 rows: `trending_metrics` (used in
`lib/recommendations/similarity.ts` isNot/select/orderBy), `series_volumes`/`series_works`
(included by series pages/routes via `volumes`), `default_ad_configs` (DefaultAdConfigManager UI +
route), `section_presence` (route), `work_semantic_profiles` (quality-assessment libs),
`content_similarity`, `ad_placements`, `ad_placement_metrics`.
Still deferred for a product call: translations tier stack (`translations`, `translation_votes`,
`translator_profiles`), living-worlds stack, `default_ad_configs`, `section_presence`, `ad_placement_metrics`.
(`src/lib/recommendations/recommendation_schema.sql` is a reference draft that still defines 4 of
the dropped tables — it is not executed; ignore those blocks if kept for docs.)

Verification of pass 4: prisma validate/generate OK, `tsc --noEmit` clean, deploy db push applied,
`prisma migrate diff` = empty, 78 tables (was 86), 870 columns, 156 FKs (11 composite), 2 CHECKs,
311 indexes, home 200.

## Change log — table-merge pass 3 (commit db88410, applied + deployed)

* **`SectionEditSuggestion` → `edit_suggestions`** (both 0 rows). `edit_suggestions` gained
  `authorComment` and nullable `blockId`; section-level proposals are rows with `type = 'section'`
  (`suggestedText` = proposedContent, `reason` = proposerComment, `originalText` = section content
  snapshot). Section-suggestion API routes keep their exact response shape and vocabulary
  (`accepted` ↔ stored `approved`). `section_versions.suggestionId` FK now points at
  `edit_suggestions`. Last PascalCase table is gone.
* **`creator_profiles` → `authors`** (0 rows). 15 profile columns (displayName, bio, profileImage,
  coverImage, featuredType, featuredWorkId, featuredBlockId, accentColor, fontStyle, backgroundStyle,
  customCSS, profileViews, lastViewedAt, isPublished, publishedAt) became columns on `authors`;
  `profile_blocks.profileId` FK re-pointed from creator_profiles to `authors`; new
  `authors.profileConfigured` preserves the old "profile row exists" behaviour for the public
  profile route. `/api/creator/profile` + `/api/profile/[username]` read/write `authors` directly;
  response shapes unchanged.
* **`contributor_profiles` → `users`** (0 rows). reputationScore, languages, skills, portfolioLinks,
  badges became columns on `users` (defaults preserved); contributor pages, `/api/user/contributor`
  and `/api/contributor/qa-vote` write `users` directly. No profile row to bootstrap any more.
* **`ad_campaigns` + `_AdCampaignToAdPlacement` dropped** (0 rows, 0 code references);
  `AdPlacement.campaigns` relation removed. `ad_placements`, `ad_placement_metrics`,
  `default_ad_configs`, `ad_impressions` untouched (still used).

Verification of pass 3: prisma validate/generate OK, `tsc --noEmit` clean, deploy db push applied,
`prisma migrate diff` = empty, 86 tables (was 91), 936 columns, 170 FKs (12 composite), 2 CHECKs,
346 indexes, `section_versions_suggestionId_fkey → edit_suggestions`, `profile_blocks` FK → `authors`, home 200.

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
  `username` from the new `author` relation, so the UI keeps working unchanged. `users.username` itself untouched.
* **`block_comments` table dropped** — deprecated, 0 rows, no code used it.
* **all remaining proposed FK constraints applied** (+25 FKs) incl. `translation_votes`,
  `images`, `content_reports.reviewedBy`, `contests.createdBy`, `works.promotedWorkId`,
  `works.officialAudiobookId`, `sections.defaultAudiobookId`, `canon_characters.firstAppearance*`,
  `content_moderation_queue.assignedTo → users`.
* **nullable pass**: `ad_impressions.sectionId` and `reading_history.sectionId` → NOT NULL (data was
  119/119 and 7/7 populated) + composite FKs. `ad_placements` / `reading_sessions` stay nullable by design
  with app-level pair guards.
* **index pass**: 62 new indexes — every FK column leading-indexed; dropped 3 duplicate indexes and
  replaced `ad_impressions.workId` with `(workId, sectionId)`. Index count 299 → 361.
* **bug fixes**: PATCH /api/edit-suggestions invalid include work; trackReadingProgress unique-violation
  on section change (→ upsert); trackReadingSession never wrote reading_sessions; ads/impression requires chapterId.

## Change log — living-world guard (commit a293572)

* `verifySourcesInWorld()` in `src/lib/living-world/canon-repository.ts` rejects source work/section/
  canonEntry that belongs to a different living world than `worldId` (canon + contradictions routes → 400).

## How the lines are drawn (why nothing overlaps)

Table boxes on a grid; edges travel only through the empty channels between rows/columns (orthogonal,
never through a box). Each vertical run in a column channel gets its own x track (interval colouring),
each horizontal run in a row gap its own y track, each endpoint its own port slot per channel.
`build.py` verifies every candidate and rejects any with a collinear overlap or a box penetration
(0 / 0 on all files here). Perpendicular crossings are minimised by force layout + seed/strategy search:
domain sheets 4–92 crossings, overview ~1,700 (156 FKs).

## Schema numbers (live DB, 2026-12-21 after pass 4)

* **78 tables** in `public` (plus `_prisma_migrations`, not drawn)
* **870 columns**, 636 NOT NULL
* **156 FK constraints** — 114 CASCADE, 34 SET NULL, 6 NO ACTION, 2 RESTRICT; **11 composite (2-column)**
* **78 primary keys** (one per table; all `id text` cuid strings)
* **41 unique indexes**; **311 indexes total**; **0 unindexed FK columns**
* **2 CHECK constraints** (the XOR pair); **0 tables with RLS**; 0 views/triggers/sequences/functions
* column types: `text` 531, `timestamp(3)` 150, `int4` 88, `float8` 56, `bool` 44, `jsonb` 1

### Hub tables (by incoming FK constraints)

| table | referenced by |
|---|---|
| `users` | 58 FKs |
| `works` | 33 FKs |
| `sections` | 21 FKs (incl. the composite pair FKs) |
| `authors` | 10 FKs |
| `living_worlds` | 6 FKs |

### Things a DB person will notice

* **4 tables still have no FK relationship at all**: `level_tiers`, `llm_usage_logs`,
  `stripe_event_logs`, `validation_rules`.
* No PascalCase table names remain (last one, `SectionEditSuggestion`, merged in pass 3).
* **Self-references**: `comments.parentId → comments.id`; `works.promotedWorkId → works.id`.
* **Two FKs to the same parent** (role pairs / plain+composite pairs): `payouts→users`,
  `payouts→author_earnings`, `creator_recommendations→users`, `author_recommendations→works`,
  `character_relationships→character_profiles`, `content_similarity→works`, `edit_suggestions→users`,
  `translation_suggestions→users`, `content_reports→users`, `image_submissions→users`, `images→users`,
  `work_collaborators→users`.
* Largest tables: `quality_assessments` 29, `users` 26, `character_profiles` 23, `works` 22, `authors` 22.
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
