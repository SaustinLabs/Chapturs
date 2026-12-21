-- Chapturs: PROPOSED foreign-key constraints for columns that are logical FKs but have no constraint in Postgres.
-- GENERATED 2026-12-21 by schema audit. NOT APPLIED. Review each ON DELETE action before running.
-- Strategy: NOT VALID first (instant; doesn't scan the table; still blocks new bad rows), then VALIDATE.

BEGIN;
ALTER TABLE "translator_profiles" ADD CONSTRAINT "translator_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE NOT VALID;
ALTER TABLE "translations" ADD CONSTRAINT "translations_workId_fkey" FOREIGN KEY ("workId") REFERENCES "works"("id") ON DELETE CASCADE NOT VALID;
ALTER TABLE "translations" ADD CONSTRAINT "translations_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "sections"("id") ON DELETE CASCADE NOT VALID;
ALTER TABLE "translations" ADD CONSTRAINT "translations_translatorId_fkey" FOREIGN KEY ("translatorId") REFERENCES "translator_profiles"("id") ON DELETE SET NULL NOT VALID;
ALTER TABLE "translation_suggestions" ADD CONSTRAINT "translation_suggestions_translationId_fkey" FOREIGN KEY ("translationId") REFERENCES "translations"("id") ON DELETE CASCADE NOT VALID;
ALTER TABLE "translation_suggestions" ADD CONSTRAINT "translation_suggestions_workId_fkey" FOREIGN KEY ("workId") REFERENCES "works"("id") ON DELETE CASCADE NOT VALID;
ALTER TABLE "translation_suggestions" ADD CONSTRAINT "translation_suggestions_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "sections"("id") ON DELETE CASCADE NOT VALID;
ALTER TABLE "translation_suggestions" ADD CONSTRAINT "translation_suggestions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE NO ACTION NOT VALID;
ALTER TABLE "translation_suggestions" ADD CONSTRAINT "translation_suggestions_reviewedBy_fkey" FOREIGN KEY ("reviewedBy") REFERENCES "users"("id") ON DELETE SET NULL NOT VALID;
ALTER TABLE "translation_votes" ADD CONSTRAINT "translation_votes_translationSuggestionId_fkey" FOREIGN KEY ("translationSuggestionId") REFERENCES "translation_suggestions"("id") ON DELETE CASCADE NOT VALID;
ALTER TABLE "translation_votes" ADD CONSTRAINT "translation_votes_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE NO ACTION NOT VALID;
ALTER TABLE "quality_assessments" ADD CONSTRAINT "quality_assessments_workId_fkey" FOREIGN KEY ("workId") REFERENCES "works"("id") ON DELETE CASCADE NOT VALID;
ALTER TABLE "quality_assessments" ADD CONSTRAINT "quality_assessments_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "sections"("id") ON DELETE CASCADE NOT VALID;
ALTER TABLE "quality_assessments" ADD CONSTRAINT "quality_assessments_reviewedBy_fkey" FOREIGN KEY ("reviewedBy") REFERENCES "users"("id") ON DELETE SET NULL NOT VALID;
ALTER TABLE "quality_assessment_history" ADD CONSTRAINT "quality_assessment_history_assessmentId_fkey" FOREIGN KEY ("assessmentId") REFERENCES "quality_assessments"("id") ON DELETE CASCADE NOT VALID;
ALTER TABLE "quality_assessment_history" ADD CONSTRAINT "quality_assessment_history_workId_fkey" FOREIGN KEY ("workId") REFERENCES "works"("id") ON DELETE CASCADE NOT VALID;
ALTER TABLE "quality_assessment_history" ADD CONSTRAINT "quality_assessment_history_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "sections"("id") ON DELETE CASCADE NOT VALID;
ALTER TABLE "quality_assessment_history" ADD CONSTRAINT "quality_assessment_history_changedBy_fkey" FOREIGN KEY ("changedBy") REFERENCES "users"("id") ON DELETE SET NULL NOT VALID;
ALTER TABLE "quality_assessment_queue" ADD CONSTRAINT "quality_assessment_queue_workId_fkey" FOREIGN KEY ("workId") REFERENCES "works"("id") ON DELETE CASCADE NOT VALID;
ALTER TABLE "quality_assessment_queue" ADD CONSTRAINT "quality_assessment_queue_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "sections"("id") ON DELETE CASCADE NOT VALID;
ALTER TABLE "assessment_feedback" ADD CONSTRAINT "assessment_feedback_assessmentId_fkey" FOREIGN KEY ("assessmentId") REFERENCES "quality_assessments"("id") ON DELETE CASCADE NOT VALID;
ALTER TABLE "assessment_feedback" ADD CONSTRAINT "assessment_feedback_workId_fkey" FOREIGN KEY ("workId") REFERENCES "works"("id") ON DELETE CASCADE NOT VALID;
ALTER TABLE "assessment_feedback" ADD CONSTRAINT "assessment_feedback_submittedBy_fkey" FOREIGN KEY ("submittedBy") REFERENCES "users"("id") ON DELETE NO ACTION NOT VALID;
ALTER TABLE "images" ADD CONSTRAINT "images_uploadedBy_fkey" FOREIGN KEY ("uploadedBy") REFERENCES "users"("id") ON DELETE NO ACTION NOT VALID;
ALTER TABLE "images" ADD CONSTRAINT "images_moderatedBy_fkey" FOREIGN KEY ("moderatedBy") REFERENCES "users"("id") ON DELETE SET NULL NOT VALID;
ALTER TABLE "image_submissions" ADD CONSTRAINT "image_submissions_reviewedBy_fkey" FOREIGN KEY ("reviewedBy") REFERENCES "users"("id") ON DELETE SET NULL NOT VALID;
ALTER TABLE "content_reports" ADD CONSTRAINT "content_reports_reviewedBy_fkey" FOREIGN KEY ("reviewedBy") REFERENCES "users"("id") ON DELETE SET NULL NOT VALID;
ALTER TABLE "content_validations" ADD CONSTRAINT "content_validations_reviewedBy_fkey" FOREIGN KEY ("reviewedBy") REFERENCES "users"("id") ON DELETE SET NULL NOT VALID;
ALTER TABLE "contests" ADD CONSTRAINT "contests_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "users"("id") ON DELETE NO ACTION NOT VALID;
ALTER TABLE "community_links" ADD CONSTRAINT "community_links_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "users"("id") ON DELETE SET NULL NOT VALID;
ALTER TABLE "site_settings" ADD CONSTRAINT "site_settings_updatedBy_fkey" FOREIGN KEY ("updatedBy") REFERENCES "users"("id") ON DELETE SET NULL NOT VALID;
ALTER TABLE "work_collaborators" ADD CONSTRAINT "work_collaborators_invitedBy_fkey" FOREIGN KEY ("invitedBy") REFERENCES "users"("id") ON DELETE NO ACTION NOT VALID;
ALTER TABLE "ad_impressions" ADD CONSTRAINT "ad_impressions_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "sections"("id") ON DELETE SET NULL NOT VALID;
ALTER TABLE "ad_placements" ADD CONSTRAINT "ad_placements_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "sections"("id") ON DELETE SET NULL NOT VALID;
ALTER TABLE "SectionEditSuggestion" ADD CONSTRAINT "SectionEditSuggestion_workId_fkey" FOREIGN KEY ("workId") REFERENCES "works"("id") ON DELETE CASCADE NOT VALID;
ALTER TABLE "edit_suggestions" ADD CONSTRAINT "edit_suggestions_workId_fkey" FOREIGN KEY ("workId") REFERENCES "works"("id") ON DELETE CASCADE NOT VALID;
ALTER TABLE "edit_suggestions" ADD CONSTRAINT "edit_suggestions_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "sections"("id") ON DELETE CASCADE NOT VALID;
ALTER TABLE "edit_suggestions" ADD CONSTRAINT "edit_suggestions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE NO ACTION NOT VALID;
ALTER TABLE "edit_suggestions" ADD CONSTRAINT "edit_suggestions_reviewedBy_fkey" FOREIGN KEY ("reviewedBy") REFERENCES "users"("id") ON DELETE SET NULL NOT VALID;
ALTER TABLE "creator_profiles" ADD CONSTRAINT "creator_profiles_featuredWorkId_fkey" FOREIGN KEY ("featuredWorkId") REFERENCES "works"("id") ON DELETE SET NULL NOT VALID;
ALTER TABLE "works" ADD CONSTRAINT "works_promotedWorkId_fkey" FOREIGN KEY ("promotedWorkId") REFERENCES "works"("id") ON DELETE SET NULL NOT VALID;
ALTER TABLE "works" ADD CONSTRAINT "works_officialAudiobookId_fkey" FOREIGN KEY ("officialAudiobookId") REFERENCES "fan_audiobooks"("id") ON DELETE SET NULL NOT VALID;
ALTER TABLE "sections" ADD CONSTRAINT "sections_defaultAudiobookId_fkey" FOREIGN KEY ("defaultAudiobookId") REFERENCES "fan_audiobooks"("id") ON DELETE SET NULL NOT VALID;
ALTER TABLE "canon_characters" ADD CONSTRAINT "canon_characters_firstAppearanceWorkId_fkey" FOREIGN KEY ("firstAppearanceWorkId") REFERENCES "works"("id") ON DELETE SET NULL NOT VALID;
ALTER TABLE "canon_characters" ADD CONSTRAINT "canon_characters_firstAppearanceSectionId_fkey" FOREIGN KEY ("firstAppearanceSectionId") REFERENCES "sections"("id") ON DELETE SET NULL NOT VALID;
ALTER TABLE "block_comments" ADD CONSTRAINT "block_comments_workId_fkey" FOREIGN KEY ("workId") REFERENCES "works"("id") ON DELETE CASCADE NOT VALID;
ALTER TABLE "block_comments" ADD CONSTRAINT "block_comments_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "sections"("id") ON DELETE CASCADE NOT VALID;
ALTER TABLE "block_comments" ADD CONSTRAINT "block_comments_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE NO ACTION NOT VALID;
ALTER TABLE "block_comments" ADD CONSTRAINT "block_comments_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "block_comments"("id") ON DELETE CASCADE NOT VALID;
ALTER TABLE "recommendation_feedback" ADD CONSTRAINT "recommendation_feedback_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "reading_sessions"("id") ON DELETE SET NULL NOT VALID;
ALTER TABLE "search_analytics" ADD CONSTRAINT "search_analytics_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "reading_sessions"("id") ON DELETE SET NULL NOT VALID;
ALTER TABLE "user_signals" ADD CONSTRAINT "user_signals_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "reading_sessions"("id") ON DELETE SET NULL NOT VALID;

-- ---- validate the constraints whose existing data is already clean ----
ALTER TABLE "translator_profiles" VALIDATE CONSTRAINT "translator_profiles_userId_fkey";
ALTER TABLE "translations" VALIDATE CONSTRAINT "translations_workId_fkey";
ALTER TABLE "translations" VALIDATE CONSTRAINT "translations_sectionId_fkey";
ALTER TABLE "translations" VALIDATE CONSTRAINT "translations_translatorId_fkey";
ALTER TABLE "translation_suggestions" VALIDATE CONSTRAINT "translation_suggestions_workId_fkey";
ALTER TABLE "translation_suggestions" VALIDATE CONSTRAINT "translation_suggestions_sectionId_fkey";
ALTER TABLE "translation_suggestions" VALIDATE CONSTRAINT "translation_suggestions_userId_fkey";
ALTER TABLE "translation_suggestions" VALIDATE CONSTRAINT "translation_suggestions_reviewedBy_fkey";
ALTER TABLE "translation_votes" VALIDATE CONSTRAINT "translation_votes_translationSuggestionId_fkey";
ALTER TABLE "translation_votes" VALIDATE CONSTRAINT "translation_votes_userId_fkey";
ALTER TABLE "quality_assessments" VALIDATE CONSTRAINT "quality_assessments_workId_fkey";
ALTER TABLE "quality_assessments" VALIDATE CONSTRAINT "quality_assessments_sectionId_fkey";
ALTER TABLE "quality_assessments" VALIDATE CONSTRAINT "quality_assessments_reviewedBy_fkey";
ALTER TABLE "quality_assessment_history" VALIDATE CONSTRAINT "quality_assessment_history_assessmentId_fkey";
ALTER TABLE "quality_assessment_history" VALIDATE CONSTRAINT "quality_assessment_history_workId_fkey";
ALTER TABLE "quality_assessment_history" VALIDATE CONSTRAINT "quality_assessment_history_sectionId_fkey";
ALTER TABLE "quality_assessment_history" VALIDATE CONSTRAINT "quality_assessment_history_changedBy_fkey";
ALTER TABLE "assessment_feedback" VALIDATE CONSTRAINT "assessment_feedback_assessmentId_fkey";
ALTER TABLE "assessment_feedback" VALIDATE CONSTRAINT "assessment_feedback_workId_fkey";
ALTER TABLE "assessment_feedback" VALIDATE CONSTRAINT "assessment_feedback_submittedBy_fkey";
ALTER TABLE "images" VALIDATE CONSTRAINT "images_uploadedBy_fkey";
ALTER TABLE "images" VALIDATE CONSTRAINT "images_moderatedBy_fkey";
ALTER TABLE "image_submissions" VALIDATE CONSTRAINT "image_submissions_reviewedBy_fkey";
ALTER TABLE "content_reports" VALIDATE CONSTRAINT "content_reports_reviewedBy_fkey";
ALTER TABLE "content_validations" VALIDATE CONSTRAINT "content_validations_reviewedBy_fkey";
ALTER TABLE "contests" VALIDATE CONSTRAINT "contests_createdBy_fkey";
ALTER TABLE "community_links" VALIDATE CONSTRAINT "community_links_createdBy_fkey";
ALTER TABLE "site_settings" VALIDATE CONSTRAINT "site_settings_updatedBy_fkey";
ALTER TABLE "work_collaborators" VALIDATE CONSTRAINT "work_collaborators_invitedBy_fkey";
ALTER TABLE "ad_impressions" VALIDATE CONSTRAINT "ad_impressions_sectionId_fkey";
ALTER TABLE "ad_placements" VALIDATE CONSTRAINT "ad_placements_sectionId_fkey";
ALTER TABLE "SectionEditSuggestion" VALIDATE CONSTRAINT "SectionEditSuggestion_workId_fkey";
ALTER TABLE "edit_suggestions" VALIDATE CONSTRAINT "edit_suggestions_workId_fkey";
ALTER TABLE "edit_suggestions" VALIDATE CONSTRAINT "edit_suggestions_sectionId_fkey";
ALTER TABLE "edit_suggestions" VALIDATE CONSTRAINT "edit_suggestions_userId_fkey";
ALTER TABLE "edit_suggestions" VALIDATE CONSTRAINT "edit_suggestions_reviewedBy_fkey";
ALTER TABLE "creator_profiles" VALIDATE CONSTRAINT "creator_profiles_featuredWorkId_fkey";
ALTER TABLE "works" VALIDATE CONSTRAINT "works_promotedWorkId_fkey";
ALTER TABLE "works" VALIDATE CONSTRAINT "works_officialAudiobookId_fkey";
ALTER TABLE "sections" VALIDATE CONSTRAINT "sections_defaultAudiobookId_fkey";
ALTER TABLE "canon_characters" VALIDATE CONSTRAINT "canon_characters_firstAppearanceWorkId_fkey";
ALTER TABLE "canon_characters" VALIDATE CONSTRAINT "canon_characters_firstAppearanceSectionId_fkey";
ALTER TABLE "block_comments" VALIDATE CONSTRAINT "block_comments_workId_fkey";
ALTER TABLE "block_comments" VALIDATE CONSTRAINT "block_comments_sectionId_fkey";
ALTER TABLE "block_comments" VALIDATE CONSTRAINT "block_comments_userId_fkey";
ALTER TABLE "block_comments" VALIDATE CONSTRAINT "block_comments_parentId_fkey";
ALTER TABLE "recommendation_feedback" VALIDATE CONSTRAINT "recommendation_feedback_sessionId_fkey";
ALTER TABLE "search_analytics" VALIDATE CONSTRAINT "search_analytics_sessionId_fkey";
ALTER TABLE "user_signals" VALIDATE CONSTRAINT "user_signals_sessionId_fkey";
COMMIT;

-- ---- NOT validated: pre-existing orphan rows to clean first ----
-- translation_suggestions.translationId : 2 of 2 populated rows point at a translations row that does not exist (translations table is empty)
-- quality_assessment_queue.workId      : 1 of 18 rows is orphaned
-- quality_assessment_queue.sectionId   : 1 of 18 rows is orphaned
-- check with:  SELECT * FROM "quality_assessment_queue" q WHERE NOT EXISTS (SELECT 1 FROM works w WHERE w.id=q."workId");
-- after fixing: ALTER TABLE ... VALIDATE CONSTRAINT ...;
