# Fix log + suggested next steps — 2026-12-21

> ## PASS 2 APPLIED (commit c89629f, deployed) — see README "Change log — normalization pass 2" for the full list
> - `edit_suggestions.username` column dropped (APIs derive `username` from the author relation; `users.username` kept)
> - `block_comments` table dropped (deprecated, 0 rows, unused)
> - remaining 25 proposed FKs applied (+ `content_moderation_queue.assignedTo → users`)
> - nullable pass: `ad_impressions.sectionId` + `reading_history.sectionId` → NOT NULL + composite FKs (12 composite total)
> - index pass: 62 indexes added (all FK columns leading-indexed; 0 left), 3 duplicate indexes dropped, 1 obsolete dropped
> - bugs fixed: PATCH /api/edit-suggestions invalid `include work`; trackReadingProgress unique-violation on section change (→ upsert);
>   trackReadingSession never wrote reading_sessions (→ creates row); ads/impression requires chapterId
> - post-deploy state: 177 FKs, 12 composite, 2 CHECKs, 361 indexes, migrate diff empty, tsc clean, home 200
> - STILL OPEN from the list below: `ad_placements.sectionId` / `reading_sessions.sectionId` stay nullable by design;
>   6 tables with no FK at all (assessment_prompt_templates, level_tiers, llm_usage_logs, premium_revenue_pools,
>   stripe_event_logs, validation_rules — nothing to constrain); content-anchor blockId/sentenceId; polymorphic targetId/sourceId;
>   RLS off on purpose; chapterId vs sectionId naming.

## What was fixed and shipped (commit 89c885c → deployed to prod)

### Database (applied through `prisma db push` in the deploy pipeline, plus raw SQL for CHECKs)
| change | detail |
|---|---|
| 10 composite FKs | `(workId, sectionId) → sections(workId, id)` on `section_versions`, `quality_assessments`, `quality_assessment_queue`, `quality_assessment_history`, `translations`, `translation_suggestions`, `edit_suggestions`; `(workId, chapterId) → sections(workId, id)` on `fan_translations`, `fan_audiobooks`; `(authorId, earningsId) → author_earnings(authorId, id)` on `payouts`. Backed by new UNIQUE indexes `sections(workId, id)` and `author_earnings(authorId, id)`. Superseded plain FKs dropped. |
| dropped dead columns | `SectionEditSuggestion.workId`, `chapter_reactions.workId` (+ their indexes) |
| split polymorphic FK | `translation_suggestions.fanTranslationId` (new, backfilled for 2 live rows) → `fan_translations.id`; `translationId` now only → `translations.id` |
| 16 new plain FKs | `translator_profiles.userId→users`†, `translations.translatorId→translator_profiles`, `translation_suggestions.userId/reviewedBy→users`, `edit_suggestions.userId/reviewedBy→users`, `quality_assessments.reviewedBy→users`, `quality_assessment_history.assessmentId→quality_assessments`, `quality_assessment_history.changedBy→users`, `content_validations.reviewedBy→users`, `ad_impressions.sectionId→sections`, `ad_placements.sectionId→sections` († = the original report) |
| 2 CHECK constraints | `content_validations_exactly_one_parent`, `content_moderation_queue_exactly_one_parent`: `num_nonnulls("workId","sectionId") = 1` (validated) |
| data repair | deleted the 1 orphan `quality_assessment_queue` row (`cmrchwiha00fvxsflzg13vmsp`); moved 2 `translation_suggestions.translationId` values into `fanTranslationId` |

Totals: FK constraints 137 → 154 (10 composite), columns 983 → 982, checks 0 → 2.
`prisma migrate diff` after deploy = empty.

### Code (same commit)
- `src/app/api/works/[id]/sections/[sectionId]/suggestions/route.ts` — no longer writes `workId`.
- `src/app/api/works/[id]/sections/[sectionId]/react/route.ts` — reaction create no longer writes `workId`.
- `src/app/api/fan-translations/[id]/suggest/route.ts` — writes `fanTranslationId` (dedupe query too).
- `src/app/api/translations/suggestions/route.ts` — POST now loads the parent `translation` and fills
  `workId/sectionId/blockId/sentenceId/language/originalText`; returns 404 for unknown translation.
  (Was failing on every POST: those columns are NOT NULL.)
- `src/app/api/reading-progress/route.ts` — rejects a `sectionId` that doesn't belong to `workId` (400).
- `src/app/api/ads/impression/route.ts` — rejects a `chapterId` that doesn't belong to `workId` (400).
- `src/lib/translators.ts`, `src/app/contributor/board/page.tsx`,
  `src/app/contributor/[username]/page.tsx` — `fanTranslation.work/.chapter` → `.section` (+ `.section.work`).
- `prisma/schema.prisma` — all of the above modelled: `Section.@@unique([workId, id])`,
  `AuthorEarnings.@@unique([authorId, id])`, composite relations, new relation fields back-refs on
  `User`/`Section`, removed `SectionVersion.work`, `ChapterReaction.work/Work.chapterReactions`,
  `FanTranslation/FanAudiobook.work + .chapter`, dropped the two `workId` scalars.

### Verification
- `npx prisma validate` OK, `npx prisma generate` OK, `npx tsc --noEmit` clean (0 errors).
- Deploy: `prisma db push` applied on GitHub runner; `pm2` reloaded chapturs; `https` app returns
  200 for `/` and `/api/reading-progress`; no errors in `pm2 logs`.
- Post-deploy `prisma migrate diff --from-url prod --to-schema-datamodel schema.prisma` → empty.
- ERD regenerated from the new schema (`overview-keys.svg`, `overview-full.svg`, 10 domain sheets,
  `chapturs-erd.html`, DBML, Mermaid): 92 tables, 982 columns, 154 FKs, 0 line overlaps (verify 0/0).

## Suggested next steps (ordered by value/effort)

1. **Finish the FK list that was out of scope this pass** — `proposed-fk-constraints.sql` still has
   ~35 constraints not applied: `images.uploadedBy/moderatedBy`, `image_submissions.reviewedBy`,
   `content_reports.reviewedBy`, `contests.createdBy`, `community_links.createdBy`,
   `site_settings.updatedBy`, `work_collaborators.invitedBy`, `content_validations.reviewedBy` (applied),
   `sections.defaultAudiobookId`, `works.officialAudiobookId`, `works.promotedWorkId`,
   `creator_profiles.featuredWorkId`, `canon_characters.firstAppearance*`,
   `block_comments.*` (drop table instead), `recommendation_feedback/search_analytics/user_signals.sessionId`.
   Each needs a Prisma relation + back-relation so `db push` keeps it.
2. **Nullable section pairs** (`ad_impressions`, `ad_placements`, `reading_history`, `reading_sessions`):
   composite FKs can't be Prisma-modelled (mixed arity). Options: (a) keep the new app guards
   (done), (b) make `sectionId NOT NULL` on `ad_impressions` / `reading_history` (data is 100%
   section-scoped today) and model composite there, (c) accept. Same for
   `content_validations`/`content_moderation_queue` — the XOR CHECK is in place; a composite pair FK
   isn't possible while workId can be NULL.
3. **Index pass** (from SCHEMA-AUDIT §4): 46 FK columns have no index with the column first —
   biggest `sections.workId` (951 rows), `ad_impressions.userId`, `collaboration_activity.workId/userId`,
   `works.authorId/livingWorldId`, `reading_history.workId/sectionId`, `subscriptions.authorId`.
   Add `@@index([...])` to Prisma models; also drop the 3 duplicate `_idx` next to `_key` indexes
   (`translator_profiles.userId`, `ad_placement_metrics.placementId`, `default_ad_configs.workId`).
4. **Decision items left open** (NORMALIZATION-AUDIT §7): `edit_suggestions.username` snapshot vs join
   (username is mutable via `/api/auth/set-username`; comment says "denormalized for performance");
   `translations.translatorId` now constrained → `translator_profiles` (verify that matches product
   intent vs `users`); `block_comments` table is deprecated + 0 rows → drop;
   rename `fan_translations.chapterId` → `sectionId` (cosmetic, churns code).
5. **Security**: 0 RLS tables / 0 policies on Supabase — at minimum revoke anon/authenticated
   direct table grants and keep all access through the app's Prisma layer.
6. **Regression tests**: add a CI check that runs `prisma migrate diff` against a disposable
   database (or just `prisma validate`) so schema drift is caught before deploy; the current
   `db push --accept-data-loss` will silently apply destructive changes.

## Files
- `README.md` — ERD map + updated numbers + this pass summary
- `NORMALIZATION-AUDIT.md` / `NORMALIZATION-MIGRATION.sql` — 3NF audit (status: applied) + the DDL draft
- `SCHEMA-AUDIT.md` / `proposed-fk-constraints.sql` — first audit, partial status notes
- `FIXES-APPLIED.md` — this file
