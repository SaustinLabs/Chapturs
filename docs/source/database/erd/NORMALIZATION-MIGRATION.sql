-- ============================================================================
-- Chapturs — normalization migration (composite FKs, XOR checks, two column drops)
-- GENERATED 2026-12-21 from the live schema + data audit. Reference draft only.
--
-- !! READ THIS BEFORE REVIEWING THE DDL BELOW !!
-- This file is the pre-implementation DRAFT kept for provenance. What actually shipped went
-- through prisma/schema.prisma + `prisma db push` (commits 89c885c + c89629f), not this script.
-- Differences vs what is live now:
--   * sections("workId","id") and author_earnings("authorId","id") UNIQUE indexes DO exist in prod
--     (created by Prisma as `sections_workId_id_key` / `author_earnings_authorId_id_key`); every
--     composite FK below is a single constraint with ONE name, validated (`convalidated = true`).
--     The old plain <tbl>_workId_fkey / _sectionId_fkey constraints were dropped by the same
--     migration (so `ADD` + `DROP` of different constraints, not duplicate names).
--   * ad_impressions / reading_history: shipped as NOT NULL sectionId + composite FK (Prisma).
--   * ad_placements / reading_sessions: the "nullable composite" DDL below was NOT applied;
--     they stayed nullable with their original plain FKs plus app-level pair checks.
--   * payouts: composite (authorId, earningsId) -> author_earnings(authorId, id) is live and
--     validated; payouts_authorId_fkey -> authors(id) also remains (different target, not a conflict).
-- Companion to NORMALIZATION-AUDIT.md. Run AFTER proposed-fk-constraints.sql
-- (that file adds the plain FKs; this file replaces the redundant workId/sectionId
--  pairs with composite FKs and removes two genuinely unused columns).
--
-- Design:
--   * composite FK (workId, sectionId) -> sections(workId, id)  [MATCH SIMPLE]
--     locks the pair together: sectionId must exist AND belong to workId.
--   * sections(workId, id) gets a UNIQUE index first (required by PG as the FK target;
--     it is already trivially unique because id is the PK).
--   * nullable-sectionId tables use ON DELETE SET NULL ("sectionId") [PG 15+ column list,
--     we are on PG 17.6] so deleting a section degrades the row to work-level.
--   * tables where the app really queries by workId keep workId (indexed denormalization),
--     but the plain (workId) and (sectionId) FKs are superseded by the composite one.
-- ============================================================================

BEGIN;

-- ---- 0. unique indexes needed as composite-FK targets ---------------------
CREATE UNIQUE INDEX IF NOT EXISTS "sections_workId_id_key"        ON "sections" ("workId", "id");
CREATE UNIQUE INDEX IF NOT EXISTS "author_earnings_authorId_id_key" ON "author_earnings" ("authorId", "id");
-- (prod: build these two CONCURRENTLY, outside a transaction, then run phase 1; both are
--  trivially unique today — id is PK / authorId is already UNIQUE — so no scan surprises.)

-- ---- 1. composite FKs: NOT NULL sectionId tables (both cols required) ------
-- both-scalars-required => fully modellable in Prisma as one composite relation
--   section Section @relation(fields: [workId, sectionId], references: [workId, id], onDelete: Cascade)
ALTER TABLE "section_versions"        ADD CONSTRAINT "section_versions_workId_sectionId_fkey"        FOREIGN KEY ("workId","sectionId") REFERENCES "sections"("workId","id") ON DELETE CASCADE NOT VALID;
ALTER TABLE "quality_assessments"     ADD CONSTRAINT "quality_assessments_workId_sectionId_fkey"     FOREIGN KEY ("workId","sectionId") REFERENCES "sections"("workId","id") ON DELETE CASCADE NOT VALID;
ALTER TABLE "quality_assessment_queue" ADD CONSTRAINT "quality_assessment_queue_workId_sectionId_fkey" FOREIGN KEY ("workId","sectionId") REFERENCES "sections"("workId","id") ON DELETE CASCADE NOT VALID;
ALTER TABLE "quality_assessment_history" ADD CONSTRAINT "quality_assessment_history_workId_sectionId_fkey" FOREIGN KEY ("workId","sectionId") REFERENCES "sections"("workId","id") ON DELETE CASCADE NOT VALID;
ALTER TABLE "translations"            ADD CONSTRAINT "translations_workId_sectionId_fkey"            FOREIGN KEY ("workId","sectionId") REFERENCES "sections"("workId","id") ON DELETE CASCADE NOT VALID;
ALTER TABLE "translation_suggestions" ADD CONSTRAINT "translation_suggestions_workId_sectionId_fkey" FOREIGN KEY ("workId","sectionId") REFERENCES "sections"("workId","id") ON DELETE CASCADE NOT VALID;
ALTER TABLE "fan_translations"        ADD CONSTRAINT "fan_translations_workId_chapterId_fkey"        FOREIGN KEY ("workId","chapterId") REFERENCES "sections"("workId","id") ON DELETE CASCADE NOT VALID;
ALTER TABLE "fan_audiobooks"          ADD CONSTRAINT "fan_audiobooks_workId_chapterId_fkey"          FOREIGN KEY ("workId","chapterId") REFERENCES "sections"("workId","id") ON DELETE CASCADE NOT VALID;
ALTER TABLE "edit_suggestions"        ADD CONSTRAINT "edit_suggestions_workId_sectionId_fkey"        FOREIGN KEY ("workId","sectionId") REFERENCES "sections"("workId","id") ON DELETE CASCADE NOT VALID;
-- replace the paired plain FKs (composite already guarantees both: section exists AND its workId = workId)
ALTER TABLE "section_versions"        DROP CONSTRAINT IF EXISTS "section_versions_workId_fkey", DROP CONSTRAINT IF EXISTS "section_versions_sectionId_fkey";
ALTER TABLE "quality_assessments"     DROP CONSTRAINT IF EXISTS "quality_assessments_workId_fkey", DROP CONSTRAINT IF EXISTS "quality_assessments_sectionId_fkey";
ALTER TABLE "quality_assessment_queue" DROP CONSTRAINT IF EXISTS "quality_assessment_queue_workId_fkey", DROP CONSTRAINT IF EXISTS "quality_assessment_queue_sectionId_fkey";
ALTER TABLE "quality_assessment_history" DROP CONSTRAINT IF EXISTS "quality_assessment_history_workId_fkey", DROP CONSTRAINT IF EXISTS "quality_assessment_history_sectionId_fkey";
ALTER TABLE "translations"            DROP CONSTRAINT IF EXISTS "translations_workId_fkey", DROP CONSTRAINT IF EXISTS "translations_sectionId_fkey";
ALTER TABLE "translation_suggestions" DROP CONSTRAINT IF EXISTS "translation_suggestions_workId_fkey", DROP CONSTRAINT IF EXISTS "translation_suggestions_sectionId_fkey";
ALTER TABLE "fan_translations"        DROP CONSTRAINT IF EXISTS "fan_translations_workId_fkey", DROP CONSTRAINT IF EXISTS "fan_translations_chapterId_fkey";
ALTER TABLE "fan_audiobooks"          DROP CONSTRAINT IF EXISTS "fan_audiobooks_workId_fkey", DROP CONSTRAINT IF EXISTS "fan_audiobooks_chapterId_fkey";
ALTER TABLE "edit_suggestions"        DROP CONSTRAINT IF EXISTS "edit_suggestions_workId_fkey", DROP CONSTRAINT IF EXISTS "edit_suggestions_sectionId_fkey";

-- ---- 2. composite FKs: nullable sectionId (MATCH SIMPLE) --------------------
-- sectionId NULL = work-level row, constraint skipped; sectionId set = must match workId.
-- (Prisma cannot model mixed optionality -> keep these four as raw-SQL FKs, see audit §ORM.)
ALTER TABLE "ad_impressions"    ADD CONSTRAINT "ad_impressions_workId_sectionId_fkey"    FOREIGN KEY ("workId","sectionId") REFERENCES "sections"("workId","id") ON DELETE SET NULL ("sectionId") NOT VALID;
ALTER TABLE "ad_placements"     ADD CONSTRAINT "ad_placements_workId_sectionId_fkey"     FOREIGN KEY ("workId","sectionId") REFERENCES "sections"("workId","id") ON DELETE SET NULL ("sectionId") NOT VALID;
ALTER TABLE "reading_history"   ADD CONSTRAINT "reading_history_workId_sectionId_fkey"   FOREIGN KEY ("workId","sectionId") REFERENCES "sections"("workId","id") ON DELETE SET NULL ("sectionId") NOT VALID;
ALTER TABLE "reading_sessions"  ADD CONSTRAINT "reading_sessions_workId_sectionId_fkey"  FOREIGN KEY ("workId","sectionId") REFERENCES "sections"("workId","id") ON DELETE SET NULL ("sectionId") NOT VALID;
-- supersede the standalone sectionId FKs where they exist; workId -> works FKs stay (needed when sectionId is NULL)
ALTER TABLE "reading_history"   DROP CONSTRAINT IF EXISTS "reading_history_sectionId_fkey";
ALTER TABLE "reading_sessions"  DROP CONSTRAINT IF EXISTS "reading_sessions_sectionId_fkey";
ALTER TABLE "ad_impressions"    DROP CONSTRAINT IF EXISTS "ad_impressions_sectionId_fkey";
ALTER TABLE "ad_placements"     DROP CONSTRAINT IF EXISTS "ad_placements_sectionId_fkey";

-- ---- 3. payouts: authorId is derivable from earningsId (author_earnings.authorId is UNIQUE)
ALTER TABLE "payouts" ADD CONSTRAINT "payouts_authorId_earningsId_fkey" FOREIGN KEY ("authorId","earningsId") REFERENCES "author_earnings"("authorId","id") ON DELETE CASCADE NOT VALID;
-- existing payouts_authorId_fkey / payouts_earningsId_fkey can stay (harmless, Prisma knows them)
-- or be dropped once Prisma models the composite pair.

-- ---- 4. XOR parent checks (work-level OR section-level, never both) -------
ALTER TABLE "content_validations"      ADD CONSTRAINT "content_validations_exactly_one_parent"       CHECK (num_nonnulls("workId","sectionId") = 1) NOT VALID;
ALTER TABLE "content_moderation_queue" ADD CONSTRAINT "content_moderation_queue_exactly_one_parent"  CHECK (num_nonnulls("workId","sectionId") = 1) NOT VALID;

-- ---- 5. drop the two columns that are truly dead ---------------------------
-- SectionEditSuggestion: workId is never read (queries use sectionId), 0 rows, no composite needed
ALTER TABLE "SectionEditSuggestion" DROP COLUMN IF EXISTS "workId";
-- chapter_reactions: workId is commented "denormalized for fast author analytics" but no query uses it
ALTER TABLE "chapter_reactions"     DROP COLUMN IF EXISTS "workId";

-- ---- 6. validate everything whose current data is clean --------------------
ALTER TABLE "section_versions"          VALIDATE CONSTRAINT "section_versions_workId_sectionId_fkey";
ALTER TABLE "quality_assessments"       VALIDATE CONSTRAINT "quality_assessments_workId_sectionId_fkey";
ALTER TABLE "quality_assessment_history" VALIDATE CONSTRAINT "quality_assessment_history_workId_sectionId_fkey";
ALTER TABLE "translations"              VALIDATE CONSTRAINT "translations_workId_sectionId_fkey";
ALTER TABLE "translation_suggestions"   VALIDATE CONSTRAINT "translation_suggestions_workId_sectionId_fkey";
ALTER TABLE "fan_translations"          VALIDATE CONSTRAINT "fan_translations_workId_chapterId_fkey";
ALTER TABLE "fan_audiobooks"            VALIDATE CONSTRAINT "fan_audiobooks_workId_chapterId_fkey";
ALTER TABLE "edit_suggestions"          VALIDATE CONSTRAINT "edit_suggestions_workId_sectionId_fkey";
ALTER TABLE "ad_impressions"            VALIDATE CONSTRAINT "ad_impressions_workId_sectionId_fkey";
ALTER TABLE "ad_placements"             VALIDATE CONSTRAINT "ad_placements_workId_sectionId_fkey";
ALTER TABLE "reading_history"           VALIDATE CONSTRAINT "reading_history_workId_sectionId_fkey";
ALTER TABLE "reading_sessions"          VALIDATE CONSTRAINT "reading_sessions_workId_sectionId_fkey";
ALTER TABLE "payouts"                   VALIDATE CONSTRAINT "payouts_authorId_earningsId_fkey";
ALTER TABLE "content_validations"       VALIDATE CONSTRAINT "content_validations_exactly_one_parent";
ALTER TABLE "content_moderation_queue"  VALIDATE CONSTRAINT "content_moderation_queue_exactly_one_parent";
-- NOT validated: quality_assessment_queue has 1 orphan row (see audit) - clean it, then:
--   ALTER TABLE "quality_assessment_queue" VALIDATE CONSTRAINT "quality_assessment_queue_workId_sectionId_fkey";

COMMIT;
