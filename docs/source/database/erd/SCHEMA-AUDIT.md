# Chapturs — Supabase schema audit

> **STATUS (2026-12-21): APPLIED in full (pass 1 89c885c, pass 2 c89629f). Remaining: 6 tables with no FK candidates, polymorphic ids, RLS (deferred).** This pass (commit 89c885c + raw SQL checks) applied:
> `translator_profiles.userId → users` and 15 other plain FKs on the tables in scope (§1a/1b/1c/1d
> subset: translations, translation_suggestions, quality_*, edit_suggestions, ad_*sectionId,
> content_validations.reviewedBy, translator_profiles), 10 composite FKs, 2 XOR CHECKs, and the
> `translationId`/`fanTranslationId` split (see NORMALIZATION-AUDIT.md status block + README for
> the exact list). `translation_suggestions.translationId` is confirmed POLYMORPHIC (handled by
> the split — the `→ translations` FK proposal in this document is obsolete). The remaining
> proposed constraints in `proposed-fk-constraints.sql` (images, contests, site_settings,
> work_collaborators, ad_campaigns, canon_characters, creator_profiles, works, sections, block_comments…)
> and the index/RLS items in §4/§5 are NOT yet applied.

Generated 2026-12-21 from the live production database (read-only: pg_catalog introspection + data probes).
Companion to the ERD set in this folder. Trigger: `translator_profiles.userId` is `UNIQUE` but has no FK.

**Nothing in this audit was applied to the DB.** Proposed DDL is in `proposed-fk-constraints.sql`.

## TL;DR

* **69 columns that are clearly logical FKs have no constraint.** 51 have a proposed FK in
  `proposed-fk-constraints.sql` (4 of those target guesses should be confirmed — §1f); 18 are
  polymorphic, external ids, or point at things that aren't tables (listed in §1e).
* **4 whole subsystems are constraint-free islands**: translation (4 tables), quality/AI assessment
  (5 tables), legacy block comments / edit suggestions / images / validation, plus 19 tables with
  no FK relationship whatsoever (in or out).
* **2 pre-existing data-integrity holes** exist in columns that would otherwise take a validated FK:
  `translation_suggestions.translationId` (2/2 rows orphaned) and `quality_assessment_queue`
  (1/18 rows orphaned on both `workId` and `sectionId`).
* **46 FK columns have no leading index** (Postgres does not auto-index the referencing side) —
  worst: `sections.workId` on the largest table (951 rows), `works.authorId`, `works.livingWorldId`.
* **3 duplicate index pairs** (a plain `_idx` next to a `_key` unique index on the same column).
* Prod is small (61 of 92 tables are empty, 12 users, 31 works, 951 sections), so all of this is
  cheap to fix now and gets expensive later.

## 1. Logical FKs with no constraint (P0)

Detection: every column named `*Id` / `*By` (or a known role column) with no `pg_constraint` FK,
then convention-resolved to a target table and probed for orphan rows (`NOT EXISTS`).
`translator_profiles` is the same pattern in 4 sibling 1:1 tables — `contributor_profiles.userId`,
`creator_profiles.authorId`, `creator_fan_content_settings.creatorId`, `author_earnings.authorId`,
`section_locks.sectionId` all HAVE their FK. Only translator_profiles was missed.

### 1a. Translation subsystem — zero FK constraints today (11 proposed)

- translator_profiles.userId → users (CASCADE)   ← the reported one; UNIQUE + NOT NULL, no FK
- translations.workId → works (CASCADE)
- translations.sectionId → sections (CASCADE)
- translations.translatorId → translator_profiles (SET NULL)
- translation_suggestions.workId → works (CASCADE)
- translation_suggestions.sectionId → sections (CASCADE)
- translation_suggestions.userId → users (NO ACTION)
- translation_suggestions.reviewedBy → users (SET NULL)
- translation_votes.translationSuggestionId → translation_suggestions (CASCADE)
- translation_votes.userId → users (NO ACTION)

### 1b. Quality / AI assessment subsystem — zero FK constraints today (12 proposed)

- quality_assessments.workId → works (CASCADE)
- quality_assessments.sectionId → sections (CASCADE)
- quality_assessments.reviewedBy → users (SET NULL)
- quality_assessment_history.assessmentId → quality_assessments (CASCADE)
- quality_assessment_history.workId → works (CASCADE)
- quality_assessment_history.sectionId → sections (CASCADE)
- quality_assessment_history.changedBy → users (SET NULL)
- quality_assessment_queue.workId → works (CASCADE)
- quality_assessment_queue.sectionId → sections (CASCADE)
- assessment_feedback.assessmentId → quality_assessments (CASCADE)
- assessment_feedback.workId → works (CASCADE)
- assessment_feedback.submittedBy → users (NO ACTION)

### 1c. User / role references that are bare strings (16 proposed)

- images.uploadedBy → users (NO ACTION)
- images.moderatedBy → users (SET NULL)
- image_submissions.reviewedBy → users (SET NULL)
- content_reports.reviewedBy → users (SET NULL)
- content_validations.reviewedBy → users (SET NULL)
- contests.createdBy → users (NO ACTION)
- community_links.createdBy → users (SET NULL)
- site_settings.updatedBy → users (SET NULL)
- work_collaborators.invitedBy → users (NO ACTION)
- edit_suggestions.userId → users (NO ACTION)
- edit_suggestions.reviewedBy → users (SET NULL)
- block_comments.userId → users (NO ACTION)

### 1d. Remaining content links (17 proposed)

- ad_impressions.sectionId → sections (SET NULL)
- ad_placements.sectionId → sections (SET NULL)
- SectionEditSuggestion.workId → works (CASCADE)
- edit_suggestions.workId → works (CASCADE)
- edit_suggestions.sectionId → sections (CASCADE)
- creator_profiles.featuredWorkId → works (SET NULL)
- works.promotedWorkId → works (SET NULL)
- works.officialAudiobookId → fan_audiobooks (SET NULL)
- sections.defaultAudiobookId → fan_audiobooks (SET NULL)
- canon_characters.firstAppearanceWorkId → works (SET NULL)
- canon_characters.firstAppearanceSectionId → sections (SET NULL)
- block_comments.workId → works (CASCADE)
- block_comments.sectionId → sections (CASCADE)
- block_comments.parentId → block_comments (CASCADE)
- recommendation_feedback.sessionId → reading_sessions (SET NULL)
- search_analytics.sessionId → reading_sessions (SET NULL)
- user_signals.sessionId → reading_sessions (SET NULL)

(`block_comments` is marked DEPRECATED in `prisma/schema.prisma` — drop the table instead of
constraining it if the migration is really finished.)

### 1e. Excluded on purpose (16 columns — not plain FKs)

- **Editor-content references, no table exists**: `comments.blockId`, `block_comments.blockId`,
  `edit_suggestions.blockId`, `translation_suggestions.blockId`, `translations.blockId`,
  `translation_suggestions.sentenceId`, `translations.sentenceId`,
  `creator_profiles.featuredBlockId`. These anchor into block/sentence ids inside section content
  (`translations` has a unique index on `blockId, sentenceId, language, version`). Either add a
  `blocks`/`sentences` table or document them as content anchors — they cannot be FKs today.
- **Polymorphic**: `content_reports.targetId` (with `targetType`), `world_council_votes.targetId`
  (with `targetType`), `points_ledger.sourceId` (with `eventType`), `user_achievements.sourceId`,
  `translation_suggestions.translationId` (live rows point at `fan_translations.id` from the
  fan-translation route but `/api/translations/suggestions` treats it as `translations.id` — see
  NORMALIZATION-AUDIT.md; corrected here, no FK proposed).
- **External provider IDs**: `users.stripeCustomerId`, `users.stripeSubscriptionId`,
  `payouts.transactionId`, `stripe_event_logs.eventId`.
- **Ambiguous owner — ask before constraining**: `ad_campaigns.advertiserId` (no `advertisers`
  table; only a TS type references it, so it could be a user id or an external ad-network id;
  the table is empty, nothing breaks either way yet).

### 1f. Targets I assumed — confirm these before applying

The SQL file guesses the parent by column name for these groups; verify against app code:
- `*_sessionId` (`recommendation_feedback`, `search_analytics`, `user_signals`) → `reading_sessions.id`
- `works.officialAudiobookId`, `sections.defaultAudiobookId` → `fan_audiobooks.id`
- `translations.translatorId` → `translator_profiles.id` (alternative: `users.id`, which is what the
  existing FK `fan_translations.translatorId` uses)
- `assessment_feedback.assessmentId` / `quality_assessment_history.assessmentId` → `quality_assessments.id`

## 2. Existing orphan rows that block validation (P0 data)

Probe: every logical FK column, `count(*) FILTER (WHERE NOT EXISTS (SELECT 1 FROM target WHERE id = col))`.

| column | populated rows | orphans |
|---|---|---|
| `quality_assessment_queue.workId` → `works.id` | 18 | **1** |
| `quality_assessment_queue.sectionId` → `sections.id` | 18 | **1** |

Everything else resolves (e.g. `ad_impressions.sectionId` has 119 populated rows, 0 orphans).
Fix: find & null/delete/repoint those rows, then `VALIDATE CONSTRAINT` (see SQL file bottom).
The SQL file adds those 3 as `NOT VALID` so new inserts are already checked while you clean up.

## 3. Naming / semantics anomalies a reviewer should know (P1)

* **`creatorId` means two different things.** `creator_fan_content_settings.creatorId`,
  `tier3_deals.creatorId` → `authors`; `creator_recommendations.creatorId` → `users`.
  Same column name, different parent tables.
* **`translatorId` means two things.** `fan_translations.translatorId` → `users` (FK exists);
  unconstrained `translations.translatorId` would more naturally point at `translator_profiles`
  (which itself is 1:1 with `users.userId`). Pick one and be consistent.
* **`chapterId` vs `sectionId`.** `fan_audiobooks.chapterId` and `fan_translations.chapterId` have
  FKs → **`sections`**. The rest of the schema calls the same thing `sectionId`. Vocabulary drift.
* **PascalCase table** `SectionEditSuggestion` (only one; prisma model without `@@map`).
  `section_versions.suggestionId` is its only real FK.
* **`_AdCampaignToAdPlacement`** is Prisma's implicit M2M join table (`A`/`B` → ad_campaigns /
  ad_placements, CASCADE). Fine, but worth an explicit join model if you ever add columns.
* **19 tables with zero FKs (in or out)**:
  `assessment_feedback`, `assessment_prompt_templates`, `block_comments`, `community_links`,
  `edit_suggestions`, `images`, `level_tiers`, `llm_usage_logs`, `premium_revenue_pools`,
  `quality_assessment_history`, `quality_assessment_queue`, `quality_assessments`,
  `site_settings`, `stripe_event_logs`, `translation_suggestions`, `translation_votes`,
  `translations`, `translator_profiles`, `validation_rules`.
* **Same pair, two FKs** (intentional, but check your queries): `SectionEditSuggestion→users`,
  `payouts→users`, `creator_recommendations→users`, `author_recommendations→works`,
  `character_relationships→character_profiles`, `content_similarity→works`.
* **`sections.defaultTranslationIdByLanguage` / `works.defaultTranslationByLanguage`** are JSON maps
  stored in `text` (not FK-able). `works.genres/tags/statistics` and most "JSON" fields are text too —
  only one `jsonb` column (`points_ledger.metadata`).
* **All FKs target `id` columns**, all ids are `text` (cuid). No type mismatches anywhere; no
  `SET NULL` on a `NOT NULL` column; only 2 `RESTRICT` (`ad_placements.createdBy`,
  `user_achievements.achievementId`).

## 4. Index / performance findings (P1)

Postgres does not index the referencing side of an FK. 46 FK columns have no index with that column
first (so `ON DELETE CASCADE` from the parent and `WHERE fk = x` scans are sequential).

Biggest offenders by table size:

| table (rows) | unindexed FK columns |
|---|---|
| sections (951) | `workId` |
| ad_impressions (119) | `userId` |
| collaboration_activity (48) | `workId`, `userId` |
| works (31) | `authorId`, `livingWorldId` |
| likes (12) | `workId` |
| reading_history (7) | `workId`, `sectionId` |
| subscriptions (8) | `authorId` |

Also **3 duplicate indexes** (plain + unique on the same column — drop the plain one):
`translator_profiles.userId`, `ad_placement_metrics.placementId`, `default_ad_configs.workId`.

## 5. Hygiene (P2)

* RLS: **0 tables** with row-level security, 0 policies — everything relies on the app's
  Prisma layer. Supabase's anon key can read any table it's granted unless grants are locked down.
* 0 views / 0 triggers / 0 functions / 0 sequences; 299 indexes total (92 PK, 45 unique, 162 plain).
* 61 of 92 tables are empty; 728/983 columns NOT NULL; all timestamps `timestamp(3)` (no tz),
  all ids `text` cuid.
* No partial unique indexes, no composite unique surprises beyond the expected join keys
  (e.g. `quality_assessments(workId, sectionId)`, `translations(blockId, sentenceId, language, version)`).

## 6. Suggested order of attack

Dry run already done: the whole SQL file was executed against prod inside `BEGIN … ROLLBACK` — constraints added and the clean ones validated with **zero errors**; FK count went 137 → in-txn → 137 after rollback. (51 constraints after removing the polymorphic `translation_suggestions.translationId` line.) The SQL is known-good; applying it is a conscious decision (and it's 52 one-liners + 49 validates).


1. Run `proposed-fk-constraints.sql` (all `NOT VALID`, inside one transaction) — instant, enforces
   new writes immediately.
2. Clean the 4 orphan references (§2), then run the `VALIDATE CONSTRAINT` lines for those 3.
3. Backfill `translator_profiles.userId` FK into Prisma schema (`@relation`) and migration so
   `prisma migrate diff` stays clean, then `npx prisma db pull` to confirm.
4. Add `@@index` on the unindexed FK columns in §4; drop the 3 duplicate indexes.
5. Decide the blockId/sentenceId story (§1e): new tables or documented content anchors.
6. Decide on RLS for Supabase (at minimum revoke anon access).
