-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "public"."users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "displayName" TEXT,
    "bio" TEXT,
    "avatar" TEXT,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "adSupportLevel" TEXT DEFAULT 'normal',
    "isPremium" BOOLEAN NOT NULL DEFAULT false,
    "stripeCustomerId" TEXT,
    "stripeSubscriptionId" TEXT,
    "bannerImage" TEXT,
    "role" TEXT NOT NULL DEFAULT 'user',
    "featuredCommentCount" INTEGER NOT NULL DEFAULT 0,
    "communityRef" TEXT,
    "preferredLanguage" TEXT DEFAULT 'en',
    "showAchievements" BOOLEAN NOT NULL DEFAULT true,
    "isContributor" BOOLEAN NOT NULL DEFAULT false,
    "reputationScore" INTEGER NOT NULL DEFAULT 0,
    "languages" TEXT NOT NULL DEFAULT '[]',
    "skills" TEXT NOT NULL DEFAULT '[]',
    "portfolioLinks" TEXT NOT NULL DEFAULT '[]',
    "badges" TEXT NOT NULL DEFAULT '[]',
    "weeklyDigestEnabled" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."authors" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "socialLinks" TEXT,
    "displayName" TEXT,
    "bio" TEXT,
    "profileImage" TEXT,
    "coverImage" TEXT,
    "featuredType" TEXT NOT NULL DEFAULT 'work',
    "featuredWorkId" TEXT,
    "featuredBlockId" TEXT,
    "accentColor" TEXT NOT NULL DEFAULT '#3B82F6',
    "fontStyle" TEXT NOT NULL DEFAULT 'default',
    "backgroundStyle" TEXT NOT NULL DEFAULT 'solid',
    "customCSS" TEXT,
    "profileViews" INTEGER NOT NULL DEFAULT 0,
    "lastViewedAt" TIMESTAMP(3),
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "publishedAt" TIMESTAMP(3),
    "profileConfigured" BOOLEAN NOT NULL DEFAULT false,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "authors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."profile_blocks" (
    "id" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "data" TEXT NOT NULL,
    "gridX" INTEGER NOT NULL,
    "gridY" INTEGER NOT NULL,
    "width" INTEGER NOT NULL DEFAULT 1,
    "height" INTEGER NOT NULL DEFAULT 1,
    "title" TEXT,
    "isVisible" BOOLEAN NOT NULL DEFAULT true,
    "order" INTEGER NOT NULL DEFAULT 0,
    "clickCount" INTEGER NOT NULL DEFAULT 0,
    "viewCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "profile_blocks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."works" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "formatType" TEXT NOT NULL,
    "coverImage" TEXT,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "maturityRating" TEXT NOT NULL DEFAULT 'PG',
    "aiUseDisclosure" TEXT NOT NULL DEFAULT 'none',
    "genres" TEXT NOT NULL,
    "tags" TEXT NOT NULL,
    "statistics" TEXT NOT NULL,
    "glossary" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "viewCount" INTEGER NOT NULL DEFAULT 0,
    "promotedWorkId" TEXT,
    "promotedBlurb" TEXT,
    "allowCrowdsourcedTranslations" BOOLEAN NOT NULL DEFAULT true,
    "defaultTranslationByLanguage" TEXT NOT NULL DEFAULT '{}',
    "officialAudiobookId" TEXT,
    "livingWorldId" TEXT,

    CONSTRAINT "works_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."sections" (
    "id" TEXT NOT NULL,
    "workId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "contentHash" TEXT,
    "wordCount" INTEGER,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "viewCount" INTEGER NOT NULL DEFAULT 0,
    "scheduledPublishAt" TIMESTAMP(3),
    "chapterNumber" INTEGER,
    "earlyAccessUntil" TIMESTAMP(3),
    "defaultTranslationIdByLanguage" TEXT NOT NULL DEFAULT '{}',
    "defaultAudiobookId" TEXT,

    CONSTRAINT "sections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."section_versions" (
    "id" TEXT NOT NULL,
    "workId" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "versionNumber" INTEGER NOT NULL,
    "content" TEXT NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'manual_save',
    "summary" TEXT,
    "createdById" TEXT NOT NULL,
    "suggestionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "section_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."section_presence" (
    "id" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "cursorAnchor" INTEGER,
    "cursorHead" INTEGER,
    "selection" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "section_presence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."section_locks" (
    "id" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "acquiredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "section_locks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."subscriptions" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "notificationsEnabled" BOOLEAN NOT NULL DEFAULT true,
    "subscribedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "subscriptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."likes" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "workId" TEXT NOT NULL,
    "likedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "likes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."bookmarks" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "workId" TEXT NOT NULL,
    "shelf" TEXT NOT NULL DEFAULT 'reading',
    "bookmarkedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bookmarks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."admin_access" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "note" TEXT,
    "addedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastLoginAt" TIMESTAMP(3),

    CONSTRAINT "admin_access_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."admin_otp_codes" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "consumedAt" TIMESTAMP(3),
    "ip" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admin_otp_codes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."admin_sessions" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "ip" TEXT,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),

    CONSTRAINT "admin_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."reading_history" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "workId" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "progress" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "scrollFraction" DOUBLE PRECISION,
    "lastReadAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reading_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."glossary_entries" (
    "id" TEXT NOT NULL,
    "workId" TEXT NOT NULL,
    "term" TEXT NOT NULL,
    "definition" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'term',
    "category" TEXT,
    "chapterIntroduced" INTEGER,
    "aliases" TEXT,
    "metadata" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "glossary_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."glossary_definition_versions" (
    "id" TEXT NOT NULL,
    "glossaryEntryId" TEXT NOT NULL,
    "definition" TEXT NOT NULL,
    "fromChapter" INTEGER NOT NULL,
    "toChapter" INTEGER,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "glossary_definition_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."character_profiles" (
    "id" TEXT NOT NULL,
    "workId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "aliases" TEXT,
    "role" TEXT,
    "firstAppearance" INTEGER,
    "imageUrl" TEXT,
    "quickGlance" TEXT,
    "physicalDescription" TEXT,
    "age" TEXT,
    "height" TEXT,
    "appearanceNotes" TEXT,
    "backstory" TEXT,
    "personalityTraits" TEXT,
    "motivations" TEXT,
    "characterArc" TEXT,
    "developmentTimeline" TEXT,
    "authorNotes" TEXT,
    "metadata" TEXT,
    "categoryLabels" TEXT,
    "allowUserSubmissions" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "character_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."character_relationships" (
    "id" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    "relatedCharacterId" TEXT NOT NULL,
    "relationshipType" TEXT NOT NULL,
    "notes" TEXT,
    "fromChapter" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "character_relationships_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."character_versions" (
    "id" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    "description" TEXT,
    "physicalDescription" TEXT,
    "backstory" TEXT,
    "personalityTraits" TEXT,
    "motivations" TEXT,
    "developmentNotes" TEXT,
    "fromChapter" INTEGER NOT NULL,
    "toChapter" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "character_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."image_submissions" (
    "id" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "imageUrl" TEXT NOT NULL,
    "artistName" TEXT NOT NULL,
    "artistLink" TEXT,
    "artistHandle" TEXT,
    "notes" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "reviewedAt" TIMESTAMP(3),
    "reviewedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "image_submissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."images" (
    "id" TEXT NOT NULL,
    "filename" TEXT NOT NULL,
    "filesize" INTEGER NOT NULL,
    "mimeType" TEXT NOT NULL,
    "width" INTEGER,
    "height" INTEGER,
    "storageKey" TEXT NOT NULL,
    "publicUrl" TEXT NOT NULL,
    "variants" TEXT,
    "uploadedBy" TEXT NOT NULL,
    "uploadedFor" TEXT,
    "entityType" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "altText" TEXT,
    "moderatedBy" TEXT,
    "moderatedAt" TIMESTAMP(3),
    "moderationNotes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "images_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."user_signals" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "workId" TEXT,
    "authorId" TEXT,
    "signalType" TEXT NOT NULL,
    "value" DOUBLE PRECISION NOT NULL,
    "metadata" TEXT,
    "sessionId" TEXT,
    "deviceType" TEXT,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_signals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."user_profiles" (
    "userId" TEXT NOT NULL,
    "genreAffinities" TEXT,
    "formatPreferences" TEXT,
    "readingPatterns" TEXT,
    "socialEngagement" TEXT,
    "qualityPreference" DOUBLE PRECISION NOT NULL DEFAULT 0.5,
    "freshnessPreference" DOUBLE PRECISION NOT NULL DEFAULT 0.5,
    "diversityPreference" DOUBLE PRECISION NOT NULL DEFAULT 0.3,
    "lastUpdated" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_profiles_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "public"."reading_sessions" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "workId" TEXT NOT NULL,
    "sectionId" TEXT,
    "sessionStart" TIMESTAMP(3) NOT NULL,
    "sessionEnd" TIMESTAMP(3),
    "durationSeconds" INTEGER,
    "wordsRead" INTEGER NOT NULL DEFAULT 0,
    "scrollDepth" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "readingSpeed" INTEGER,
    "interactions" TEXT,
    "deviceType" TEXT,
    "referrer" TEXT,

    CONSTRAINT "reading_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."content_similarity" (
    "workId1" TEXT NOT NULL,
    "workId2" TEXT NOT NULL,
    "similarityScore" DOUBLE PRECISION NOT NULL,
    "similarityType" TEXT NOT NULL,
    "computedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "content_similarity_pkey" PRIMARY KEY ("workId1","workId2","similarityType")
);

-- CreateTable
CREATE TABLE "public"."work_semantic_profiles" (
    "workId" TEXT NOT NULL,
    "tone" TEXT NOT NULL,
    "themes" TEXT NOT NULL,
    "tropes" TEXT NOT NULL,
    "pacing" TEXT NOT NULL,
    "perspective" TEXT NOT NULL,
    "audience" TEXT NOT NULL,
    "allTags" TEXT NOT NULL,
    "computedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "work_semantic_profiles_pkey" PRIMARY KEY ("workId")
);

-- CreateTable
CREATE TABLE "public"."author_recommendations" (
    "id" TEXT NOT NULL,
    "workId" TEXT NOT NULL,
    "recommendedWorkId" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "author_recommendations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."ad_placements" (
    "id" TEXT NOT NULL,
    "workId" TEXT NOT NULL,
    "sectionId" TEXT,
    "placementType" TEXT NOT NULL,
    "format" TEXT NOT NULL,
    "position" TEXT NOT NULL,
    "revenueShare" DOUBLE PRECISION NOT NULL DEFAULT 0.7,
    "targeting" TEXT NOT NULL,
    "displaySettings" TEXT NOT NULL,
    "creatorNotes" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "requiresApproval" BOOLEAN NOT NULL DEFAULT false,
    "contentFilters" TEXT NOT NULL DEFAULT '[]',
    "approvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdBy" TEXT NOT NULL,

    CONSTRAINT "ad_placements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."ad_placement_metrics" (
    "id" TEXT NOT NULL,
    "placementId" TEXT NOT NULL,
    "impressions" INTEGER NOT NULL DEFAULT 0,
    "clicks" INTEGER NOT NULL DEFAULT 0,
    "conversions" INTEGER NOT NULL DEFAULT 0,
    "revenue" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "ctr" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "cpm" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "cpc" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "conversionRate" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "viewabilityRate" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "completionRate" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "engagementTime" INTEGER NOT NULL DEFAULT 0,
    "dailyMetrics" TEXT NOT NULL DEFAULT '{}',
    "weeklyMetrics" TEXT NOT NULL DEFAULT '{}',
    "monthlyMetrics" TEXT NOT NULL DEFAULT '{}',
    "lastUpdated" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ad_placement_metrics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."creator_recommendations" (
    "id" TEXT NOT NULL,
    "creatorId" TEXT NOT NULL,
    "recommendedWorkId" TEXT NOT NULL,
    "recommendedAuthorId" TEXT NOT NULL,
    "template" TEXT NOT NULL,
    "customMessage" TEXT,
    "similarityReason" TEXT,
    "personalRating" INTEGER DEFAULT 5,
    "placementTargets" TEXT NOT NULL,
    "displaySettings" TEXT NOT NULL,
    "impressions" INTEGER NOT NULL DEFAULT 0,
    "clicks" INTEGER NOT NULL DEFAULT 0,
    "conversions" INTEGER NOT NULL DEFAULT 0,
    "revenue" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "approvedByRecommendee" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "creator_recommendations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."default_ad_configs" (
    "id" TEXT NOT NULL,
    "workId" TEXT NOT NULL,
    "hasCustomPlacements" BOOLEAN NOT NULL DEFAULT false,
    "defaultSidebarRight" BOOLEAN NOT NULL DEFAULT true,
    "defaultSidebarLeft" BOOLEAN NOT NULL DEFAULT false,
    "defaultChapterEnd" BOOLEAN NOT NULL DEFAULT true,
    "defaultBetweenChapters" BOOLEAN NOT NULL DEFAULT false,
    "platformRevenueShare" DOUBLE PRECISION NOT NULL DEFAULT 0.3,
    "creatorRevenueShare" DOUBLE PRECISION NOT NULL DEFAULT 0.7,
    "allowExternalAds" BOOLEAN NOT NULL DEFAULT true,
    "allowCreatorRecs" BOOLEAN NOT NULL DEFAULT true,
    "allowPlatformAds" BOOLEAN NOT NULL DEFAULT true,
    "maxAdsPerSession" INTEGER NOT NULL DEFAULT 5,
    "minTimeBetweenAds" INTEGER NOT NULL DEFAULT 30,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "default_ad_configs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."content_validations" (
    "id" TEXT NOT NULL,
    "workId" TEXT,
    "sectionId" TEXT,
    "validationType" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "score" DOUBLE PRECISION,
    "details" TEXT,
    "reviewedBy" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "content_validations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."content_moderation_queue" (
    "id" TEXT NOT NULL,
    "workId" TEXT,
    "sectionId" TEXT,
    "priority" TEXT NOT NULL DEFAULT 'normal',
    "reason" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'queued',
    "assignedTo" TEXT,
    "assignedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "content_moderation_queue_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."validation_rules" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "config" TEXT NOT NULL,
    "severity" TEXT NOT NULL DEFAULT 'medium',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "validation_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."quality_assessment_queue" (
    "id" TEXT NOT NULL,
    "workId" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "priority" TEXT NOT NULL DEFAULT 'normal',
    "status" TEXT NOT NULL DEFAULT 'queued',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lastAttempt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "retryAfter" TIMESTAMP(3),
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "quality_assessment_queue_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."quality_assessments" (
    "id" TEXT NOT NULL,
    "workId" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "overallScore" DOUBLE PRECISION NOT NULL,
    "writingQuality" DOUBLE PRECISION NOT NULL,
    "storytelling" DOUBLE PRECISION NOT NULL,
    "characterization" DOUBLE PRECISION NOT NULL,
    "worldBuilding" DOUBLE PRECISION NOT NULL,
    "engagement" DOUBLE PRECISION NOT NULL,
    "originality" DOUBLE PRECISION NOT NULL,
    "qualityTier" TEXT NOT NULL,
    "discoveryTags" TEXT NOT NULL,
    "feedbackMessage" TEXT NOT NULL,
    "earlyReview" TEXT,
    "cumulativeReview" TEXT,
    "cumulativeReviewUpdatedAt" TIMESTAMP(3),
    "cumulativeReviewChapterCount" INTEGER,
    "boostMultiplier" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "boostExpiry" TIMESTAMP(3),
    "boostReason" TEXT,
    "model" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "processingTime" INTEGER,
    "tokenCount" INTEGER,
    "status" TEXT NOT NULL DEFAULT 'active',
    "reviewedBy" TEXT,
    "reviewNotes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "quality_assessments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."llm_usage_logs" (
    "id" TEXT NOT NULL,
    "service" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "promptTokens" INTEGER NOT NULL,
    "completionTokens" INTEGER NOT NULL,
    "totalTokens" INTEGER NOT NULL,
    "estimatedCost" DOUBLE PRECISION,
    "duration" INTEGER,
    "success" BOOLEAN NOT NULL,
    "errorMessage" TEXT,
    "metadata" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "llm_usage_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."translations" (
    "id" TEXT NOT NULL,
    "workId" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "blockId" TEXT NOT NULL,
    "sentenceId" TEXT NOT NULL,
    "language" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "translatorId" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "upvotes" INTEGER NOT NULL DEFAULT 0,
    "downvotes" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "rank" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "translations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."translation_suggestions" (
    "id" TEXT NOT NULL,
    "translationId" TEXT,
    "fanTranslationId" TEXT,
    "workId" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "blockId" TEXT NOT NULL,
    "sentenceId" TEXT NOT NULL,
    "language" TEXT NOT NULL,
    "originalText" TEXT NOT NULL,
    "suggestedText" TEXT NOT NULL,
    "reason" TEXT,
    "userId" TEXT NOT NULL,
    "votes" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "reviewedBy" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "translation_suggestions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."translator_profiles" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "languages" TEXT NOT NULL,
    "trustLevel" TEXT NOT NULL DEFAULT 'community',
    "translationCount" INTEGER NOT NULL DEFAULT 0,
    "approvalRate" DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    "averageVotes" DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    "badges" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "translator_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."edit_suggestions" (
    "id" TEXT NOT NULL,
    "workId" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "blockId" TEXT,
    "type" TEXT NOT NULL,
    "originalText" TEXT NOT NULL,
    "suggestedText" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "reason" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "reviewedBy" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "authorComment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "edit_suggestions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."comments" (
    "id" TEXT NOT NULL,
    "workId" TEXT NOT NULL,
    "sectionId" TEXT,
    "blockId" TEXT,
    "userId" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "parentId" TEXT,
    "paragraphIndex" INTEGER,
    "textStart" INTEGER,
    "textEnd" INTEGER,
    "highlightedText" TEXT,
    "isEdited" BOOLEAN NOT NULL DEFAULT false,
    "isPinned" BOOLEAN NOT NULL DEFAULT false,
    "isHidden" BOOLEAN NOT NULL DEFAULT false,
    "isFeatured" BOOLEAN NOT NULL DEFAULT false,
    "isResolved" BOOLEAN NOT NULL DEFAULT false,
    "editedAt" TIMESTAMP(3),
    "featuredAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "reactions" TEXT,

    CONSTRAINT "comments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."comment_likes" (
    "id" TEXT NOT NULL,
    "commentId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "comment_likes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."comment_reports" (
    "id" TEXT NOT NULL,
    "commentId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "details" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "comment_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."translation_votes" (
    "id" TEXT NOT NULL,
    "translationSuggestionId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "vote" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "translation_votes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."fan_translations" (
    "id" TEXT NOT NULL,
    "workId" TEXT NOT NULL,
    "chapterId" TEXT NOT NULL,
    "languageCode" TEXT NOT NULL,
    "tier" TEXT NOT NULL,
    "isDefaultForLanguage" BOOLEAN NOT NULL DEFAULT false,
    "editCount" INTEGER NOT NULL DEFAULT 0,
    "translatorId" TEXT,
    "translatedTitle" TEXT NOT NULL,
    "translatedContent" TEXT NOT NULL,
    "translationNotes" TEXT,
    "readabilityAvg" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "comprehensionAvg" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "polishAvg" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "qualityOverall" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "ratingCount" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'active',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fan_translations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."fan_audiobooks" (
    "id" TEXT NOT NULL,
    "workId" TEXT NOT NULL,
    "chapterId" TEXT NOT NULL,
    "tier" TEXT NOT NULL,
    "isOfficialHouseVersion" BOOLEAN NOT NULL DEFAULT false,
    "narratorId" TEXT,
    "audioUrl" TEXT NOT NULL,
    "durationSeconds" INTEGER NOT NULL,
    "narratorNotes" TEXT,
    "readabilityAvg" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "comprehensionAvg" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "polishAvg" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "qualityOverall" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "ratingCount" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'active',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fan_audiobooks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."fan_content_votes" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "fanTranslationId" TEXT,
    "fanAudiobookId" TEXT,
    "readabilityRating" INTEGER NOT NULL,
    "comprehensionRating" INTEGER NOT NULL,
    "polishRating" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fan_content_votes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."creator_fan_content_settings" (
    "id" TEXT NOT NULL,
    "creatorId" TEXT NOT NULL,
    "allowTier3Translations" BOOLEAN NOT NULL DEFAULT true,
    "allowTier3Audiobooks" BOOLEAN NOT NULL DEFAULT true,
    "defaultTranslationRevenueShare" DOUBLE PRECISION NOT NULL DEFAULT 0.30,
    "defaultAudiobookRevenueShare" DOUBLE PRECISION NOT NULL DEFAULT 0.40,
    "requireCustomDealApproval" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "creator_fan_content_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."tier3_deals" (
    "id" TEXT NOT NULL,
    "workId" TEXT NOT NULL,
    "creatorId" TEXT NOT NULL,
    "contributorId" TEXT NOT NULL,
    "contentType" TEXT NOT NULL DEFAULT 'TRANSLATION',
    "languageCode" TEXT,
    "revenueSharePercent" DOUBLE PRECISION NOT NULL,
    "exclusivityDuration" INTEGER,
    "externalLinkAllow" BOOLEAN NOT NULL DEFAULT true,
    "status" TEXT NOT NULL DEFAULT 'pending_creator',
    "rejectionReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "acceptedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),

    CONSTRAINT "tier3_deals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."series" (
    "id" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "coverImage" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ongoing',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "series_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."series_volumes" (
    "id" TEXT NOT NULL,
    "seriesId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "orderIndex" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "series_volumes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."series_works" (
    "id" TEXT NOT NULL,
    "seriesId" TEXT NOT NULL,
    "workId" TEXT NOT NULL,
    "volumeId" TEXT,
    "orderIndex" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "series_works_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."work_collaborators" (
    "id" TEXT NOT NULL,
    "workId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "permissions" TEXT NOT NULL,
    "revenueShare" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "invitedBy" TEXT NOT NULL,
    "invitedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "acceptedAt" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'pending',

    CONSTRAINT "work_collaborators_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."collaboration_activity" (
    "id" TEXT NOT NULL,
    "workId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "details" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "collaboration_activity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."notifications" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "url" TEXT,
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."contests" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "rules" TEXT NOT NULL,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3) NOT NULL,
    "submissionDeadline" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "prizePool" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "prizeSplit" TEXT NOT NULL,
    "theme" TEXT,
    "genres" TEXT,
    "minWordCount" INTEGER,
    "maxWordCount" INTEGER,
    "judges" TEXT NOT NULL,
    "createdBy" TEXT NOT NULL,
    "adRevenueShare" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "adRevenueFunded" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "contests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."contest_entries" (
    "id" TEXT NOT NULL,
    "contestId" TEXT NOT NULL,
    "workId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "score" DOUBLE PRECISION,
    "placement" INTEGER,
    "prizeAmount" DOUBLE PRECISION,
    "paidOut" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "contest_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."work_ratings" (
    "id" TEXT NOT NULL,
    "workId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "overall" INTEGER NOT NULL DEFAULT 0,
    "writing" INTEGER,
    "plot" INTEGER,
    "characters" INTEGER,
    "worldBuilding" INTEGER,
    "pacing" INTEGER,
    "review" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "work_ratings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."reading_lists" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "isPublic" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "reading_lists_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."reading_list_items" (
    "id" TEXT NOT NULL,
    "readingListId" TEXT NOT NULL,
    "workId" TEXT NOT NULL,
    "orderIndex" INTEGER NOT NULL DEFAULT 0,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reading_list_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."ad_impressions" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "authorId" TEXT NOT NULL,
    "workId" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "placement" TEXT NOT NULL,
    "adType" TEXT NOT NULL,
    "revenue" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "clicked" BOOLEAN NOT NULL DEFAULT false,
    "language" TEXT,
    "settledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ad_impressions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."revenue_splits" (
    "id" TEXT NOT NULL,
    "impressionId" TEXT NOT NULL,
    "workId" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "payeeUserId" TEXT NOT NULL,
    "payeeAuthorId" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "sharePct" DOUBLE PRECISION NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "revenue_splits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."tips" (
    "id" TEXT NOT NULL,
    "fromUserId" TEXT,
    "toAuthorId" TEXT NOT NULL,
    "workId" TEXT,
    "amount" DOUBLE PRECISION NOT NULL,
    "platformFee" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "creatorAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "message" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "stripeSessionId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "tips_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."author_earnings" (
    "id" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "totalImpressions" INTEGER NOT NULL DEFAULT 0,
    "totalClicks" INTEGER NOT NULL DEFAULT 0,
    "totalRevenue" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "premiumRevenue" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "tipRevenue" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "contestRevenue" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "pendingPayout" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "lifetimePayout" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "lastCalculatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "author_earnings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."payouts" (
    "id" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "earningsId" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "method" TEXT,
    "transactionId" TEXT,
    "requestedById" TEXT,
    "requestedAt" TIMESTAMP(3),
    "processedById" TEXT,
    "failureReason" TEXT,
    "idempotencyKey" TEXT,
    "processedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payouts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."stripe_event_logs" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'running',
    "errorMessage" TEXT,
    "processedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stripe_event_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."premium_revenue" (
    "id" TEXT NOT NULL,
    "stripeInvoiceId" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'usd',
    "status" TEXT NOT NULL DEFAULT 'paid',
    "periodMonth" TEXT NOT NULL,
    "userId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "premium_revenue_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."premium_pool_runs" (
    "id" TEXT NOT NULL,
    "month" TEXT NOT NULL,
    "grossRevenue" DOUBLE PRECISION NOT NULL,
    "creatorSharePct" DOUBLE PRECISION NOT NULL,
    "creatorPool" DOUBLE PRECISION NOT NULL,
    "platformShare" DOUBLE PRECISION NOT NULL,
    "totalReadingSeconds" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "distributedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "premium_pool_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."premium_pool_distributions" (
    "id" TEXT NOT NULL,
    "runId" TEXT NOT NULL,
    "month" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "readingSeconds" DOUBLE PRECISION NOT NULL,
    "sharePct" DOUBLE PRECISION NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "premium_pool_distributions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."content_reports" (
    "id" TEXT NOT NULL,
    "reportedBy" TEXT NOT NULL,
    "targetType" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "details" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "reviewedBy" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "reviewNotes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "content_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."site_settings" (
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'string',
    "label" TEXT NOT NULL,
    "description" TEXT,
    "group" TEXT NOT NULL DEFAULT 'general',
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedBy" TEXT,

    CONSTRAINT "site_settings_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "public"."chapter_reactions" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "emoji" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "chapter_reactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."community_links" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "description" TEXT,
    "genres" TEXT,
    "clickCount" INTEGER NOT NULL DEFAULT 0,
    "signupCount" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "community_links_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."achievements" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "badgeIcon" TEXT NOT NULL,
    "pointValue" INTEGER NOT NULL DEFAULT 0,
    "tier" TEXT NOT NULL DEFAULT 'bronze',
    "category" TEXT NOT NULL DEFAULT 'author',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "achievements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."user_achievements" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "achievementId" TEXT NOT NULL,
    "awardedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sourceId" TEXT,
    "isFeatured" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "user_achievements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."points_ledger" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "points" INTEGER NOT NULL,
    "sourceId" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "points_ledger_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."level_tiers" (
    "id" TEXT NOT NULL,
    "level" INTEGER NOT NULL,
    "minPoints" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "badge" TEXT NOT NULL,

    CONSTRAINT "level_tiers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."living_worlds" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "theBeginning" TEXT,
    "theEnd" TEXT,
    "coverImage" TEXT,
    "status" TEXT NOT NULL DEFAULT 'active',
    "founderId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "living_worlds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."canon_entries" (
    "id" TEXT NOT NULL,
    "worldId" TEXT NOT NULL,
    "entryType" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "sourceWorkId" TEXT,
    "sourceSectionId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'proposed',
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "canon_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."canon_characters" (
    "id" TEXT NOT NULL,
    "worldId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "aliases" TEXT,
    "description" TEXT,
    "traits" TEXT,
    "firstAppearanceWorkId" TEXT,
    "firstAppearanceSectionId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'active',
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "canon_characters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."lore_contradiction_flags" (
    "id" TEXT NOT NULL,
    "worldId" TEXT NOT NULL,
    "canonEntryId" TEXT,
    "description" TEXT NOT NULL,
    "sourceWorkId" TEXT,
    "sourceSectionId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'open',
    "resolvedById" TEXT,
    "resolvedAt" TIMESTAMP(3),
    "resolution" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lore_contradiction_flags_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."world_council_members" (
    "worldId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'member',
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "world_council_members_pkey" PRIMARY KEY ("worldId","userId")
);

-- CreateTable
CREATE TABLE "public"."world_council_votes" (
    "id" TEXT NOT NULL,
    "worldId" TEXT NOT NULL,
    "voterId" TEXT NOT NULL,
    "targetType" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,
    "vote" TEXT NOT NULL DEFAULT 'approve',
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "world_council_votes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."trending_metrics" (
    "workId" TEXT NOT NULL,
    "trendingScore" DOUBLE PRECISION NOT NULL,
    "velocity1h" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "velocity24h" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "velocity7d" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "peakTime" INTEGER,
    "lastUpdated" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "trending_metrics_pkey" PRIMARY KEY ("workId")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "public"."users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "public"."users"("username");

-- CreateIndex
CREATE UNIQUE INDEX "authors_userId_key" ON "public"."authors"("userId");

-- CreateIndex
CREATE INDEX "authors_featuredWorkId_idx" ON "public"."authors"("featuredWorkId");

-- CreateIndex
CREATE INDEX "profile_blocks_profileId_order_idx" ON "public"."profile_blocks"("profileId", "order");

-- CreateIndex
CREATE INDEX "works_authorId_idx" ON "public"."works"("authorId");

-- CreateIndex
CREATE INDEX "works_livingWorldId_idx" ON "public"."works"("livingWorldId");

-- CreateIndex
CREATE INDEX "works_promotedWorkId_idx" ON "public"."works"("promotedWorkId");

-- CreateIndex
CREATE INDEX "works_officialAudiobookId_idx" ON "public"."works"("officialAudiobookId");

-- CreateIndex
CREATE INDEX "sections_defaultAudiobookId_idx" ON "public"."sections"("defaultAudiobookId");

-- CreateIndex
CREATE INDEX "sections_contentHash_idx" ON "public"."sections"("contentHash");

-- CreateIndex
CREATE UNIQUE INDEX "sections_workId_id_key" ON "public"."sections"("workId", "id");

-- CreateIndex
CREATE INDEX "section_versions_workId_sectionId_createdAt_idx" ON "public"."section_versions"("workId", "sectionId", "createdAt");

-- CreateIndex
CREATE INDEX "section_versions_createdById_idx" ON "public"."section_versions"("createdById");

-- CreateIndex
CREATE INDEX "section_versions_suggestionId_idx" ON "public"."section_versions"("suggestionId");

-- CreateIndex
CREATE UNIQUE INDEX "section_versions_sectionId_versionNumber_key" ON "public"."section_versions"("sectionId", "versionNumber");

-- CreateIndex
CREATE INDEX "section_presence_sectionId_expiresAt_idx" ON "public"."section_presence"("sectionId", "expiresAt");

-- CreateIndex
CREATE INDEX "section_presence_userId_idx" ON "public"."section_presence"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "section_presence_sectionId_userId_key" ON "public"."section_presence"("sectionId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "section_locks_sectionId_key" ON "public"."section_locks"("sectionId");

-- CreateIndex
CREATE INDEX "section_locks_userId_idx" ON "public"."section_locks"("userId");

-- CreateIndex
CREATE INDEX "subscriptions_authorId_idx" ON "public"."subscriptions"("authorId");

-- CreateIndex
CREATE UNIQUE INDEX "subscriptions_userId_authorId_key" ON "public"."subscriptions"("userId", "authorId");

-- CreateIndex
CREATE INDEX "likes_workId_idx" ON "public"."likes"("workId");

-- CreateIndex
CREATE UNIQUE INDEX "likes_userId_workId_key" ON "public"."likes"("userId", "workId");

-- CreateIndex
CREATE INDEX "bookmarks_workId_idx" ON "public"."bookmarks"("workId");

-- CreateIndex
CREATE UNIQUE INDEX "bookmarks_userId_workId_key" ON "public"."bookmarks"("userId", "workId");

-- CreateIndex
CREATE UNIQUE INDEX "admin_access_email_key" ON "public"."admin_access"("email");

-- CreateIndex
CREATE INDEX "admin_otp_codes_email_createdAt_idx" ON "public"."admin_otp_codes"("email", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "admin_sessions_tokenHash_key" ON "public"."admin_sessions"("tokenHash");

-- CreateIndex
CREATE INDEX "admin_sessions_email_idx" ON "public"."admin_sessions"("email");

-- CreateIndex
CREATE INDEX "reading_history_workId_sectionId_idx" ON "public"."reading_history"("workId", "sectionId");

-- CreateIndex
CREATE UNIQUE INDEX "reading_history_userId_workId_key" ON "public"."reading_history"("userId", "workId");

-- CreateIndex
CREATE INDEX "glossary_entries_workId_idx" ON "public"."glossary_entries"("workId");

-- CreateIndex
CREATE INDEX "glossary_entries_term_idx" ON "public"."glossary_entries"("term");

-- CreateIndex
CREATE INDEX "glossary_entries_type_idx" ON "public"."glossary_entries"("type");

-- CreateIndex
CREATE INDEX "glossary_definition_versions_glossaryEntryId_idx" ON "public"."glossary_definition_versions"("glossaryEntryId");

-- CreateIndex
CREATE INDEX "glossary_definition_versions_fromChapter_idx" ON "public"."glossary_definition_versions"("fromChapter");

-- CreateIndex
CREATE INDEX "character_profiles_workId_idx" ON "public"."character_profiles"("workId");

-- CreateIndex
CREATE INDEX "character_profiles_name_idx" ON "public"."character_profiles"("name");

-- CreateIndex
CREATE INDEX "character_relationships_characterId_idx" ON "public"."character_relationships"("characterId");

-- CreateIndex
CREATE INDEX "character_relationships_relatedCharacterId_idx" ON "public"."character_relationships"("relatedCharacterId");

-- CreateIndex
CREATE INDEX "character_versions_characterId_idx" ON "public"."character_versions"("characterId");

-- CreateIndex
CREATE INDEX "character_versions_fromChapter_idx" ON "public"."character_versions"("fromChapter");

-- CreateIndex
CREATE INDEX "image_submissions_reviewedBy_idx" ON "public"."image_submissions"("reviewedBy");

-- CreateIndex
CREATE INDEX "image_submissions_characterId_idx" ON "public"."image_submissions"("characterId");

-- CreateIndex
CREATE INDEX "image_submissions_userId_idx" ON "public"."image_submissions"("userId");

-- CreateIndex
CREATE INDEX "image_submissions_status_idx" ON "public"."image_submissions"("status");

-- CreateIndex
CREATE UNIQUE INDEX "images_storageKey_key" ON "public"."images"("storageKey");

-- CreateIndex
CREATE INDEX "images_uploadedBy_idx" ON "public"."images"("uploadedBy");

-- CreateIndex
CREATE INDEX "images_moderatedBy_idx" ON "public"."images"("moderatedBy");

-- CreateIndex
CREATE INDEX "images_uploadedFor_idx" ON "public"."images"("uploadedFor");

-- CreateIndex
CREATE INDEX "images_entityType_idx" ON "public"."images"("entityType");

-- CreateIndex
CREATE INDEX "images_status_idx" ON "public"."images"("status");

-- CreateIndex
CREATE INDEX "images_createdAt_idx" ON "public"."images"("createdAt");

-- CreateIndex
CREATE INDEX "user_signals_userId_idx" ON "public"."user_signals"("userId");

-- CreateIndex
CREATE INDEX "user_signals_workId_idx" ON "public"."user_signals"("workId");

-- CreateIndex
CREATE INDEX "user_signals_signalType_idx" ON "public"."user_signals"("signalType");

-- CreateIndex
CREATE INDEX "user_signals_timestamp_idx" ON "public"."user_signals"("timestamp");

-- CreateIndex
CREATE INDEX "user_signals_userId_signalType_timestamp_idx" ON "public"."user_signals"("userId", "signalType", "timestamp");

-- CreateIndex
CREATE INDEX "user_signals_authorId_idx" ON "public"."user_signals"("authorId");

-- CreateIndex
CREATE INDEX "user_signals_sessionId_idx" ON "public"."user_signals"("sessionId");

-- CreateIndex
CREATE INDEX "reading_sessions_userId_idx" ON "public"."reading_sessions"("userId");

-- CreateIndex
CREATE INDEX "reading_sessions_workId_idx" ON "public"."reading_sessions"("workId");

-- CreateIndex
CREATE INDEX "reading_sessions_durationSeconds_idx" ON "public"."reading_sessions"("durationSeconds");

-- CreateIndex
CREATE INDEX "reading_sessions_sectionId_idx" ON "public"."reading_sessions"("sectionId");

-- CreateIndex
CREATE INDEX "content_similarity_similarityScore_idx" ON "public"."content_similarity"("similarityScore" DESC);

-- CreateIndex
CREATE INDEX "content_similarity_workId2_idx" ON "public"."content_similarity"("workId2");

-- CreateIndex
CREATE INDEX "author_recommendations_workId_sortOrder_idx" ON "public"."author_recommendations"("workId", "sortOrder");

-- CreateIndex
CREATE INDEX "author_recommendations_recommendedWorkId_idx" ON "public"."author_recommendations"("recommendedWorkId");

-- CreateIndex
CREATE UNIQUE INDEX "author_recommendations_workId_recommendedWorkId_key" ON "public"."author_recommendations"("workId", "recommendedWorkId");

-- CreateIndex
CREATE INDEX "ad_placements_workId_idx" ON "public"."ad_placements"("workId");

-- CreateIndex
CREATE INDEX "ad_placements_createdBy_idx" ON "public"."ad_placements"("createdBy");

-- CreateIndex
CREATE INDEX "ad_placements_placementType_idx" ON "public"."ad_placements"("placementType");

-- CreateIndex
CREATE INDEX "ad_placements_isActive_idx" ON "public"."ad_placements"("isActive");

-- CreateIndex
CREATE INDEX "ad_placements_sectionId_idx" ON "public"."ad_placements"("sectionId");

-- CreateIndex
CREATE UNIQUE INDEX "ad_placement_metrics_placementId_key" ON "public"."ad_placement_metrics"("placementId");

-- CreateIndex
CREATE INDEX "ad_placement_metrics_lastUpdated_idx" ON "public"."ad_placement_metrics"("lastUpdated");

-- CreateIndex
CREATE INDEX "creator_recommendations_creatorId_idx" ON "public"."creator_recommendations"("creatorId");

-- CreateIndex
CREATE INDEX "creator_recommendations_recommendedWorkId_idx" ON "public"."creator_recommendations"("recommendedWorkId");

-- CreateIndex
CREATE INDEX "creator_recommendations_recommendedAuthorId_idx" ON "public"."creator_recommendations"("recommendedAuthorId");

-- CreateIndex
CREATE INDEX "creator_recommendations_isActive_idx" ON "public"."creator_recommendations"("isActive");

-- CreateIndex
CREATE UNIQUE INDEX "default_ad_configs_workId_key" ON "public"."default_ad_configs"("workId");

-- CreateIndex
CREATE INDEX "default_ad_configs_hasCustomPlacements_idx" ON "public"."default_ad_configs"("hasCustomPlacements");

-- CreateIndex
CREATE INDEX "content_validations_workId_idx" ON "public"."content_validations"("workId");

-- CreateIndex
CREATE INDEX "content_validations_sectionId_idx" ON "public"."content_validations"("sectionId");

-- CreateIndex
CREATE INDEX "content_validations_validationType_idx" ON "public"."content_validations"("validationType");

-- CreateIndex
CREATE INDEX "content_validations_status_idx" ON "public"."content_validations"("status");

-- CreateIndex
CREATE INDEX "content_validations_reviewedBy_idx" ON "public"."content_validations"("reviewedBy");

-- CreateIndex
CREATE INDEX "content_moderation_queue_workId_idx" ON "public"."content_moderation_queue"("workId");

-- CreateIndex
CREATE INDEX "content_moderation_queue_sectionId_idx" ON "public"."content_moderation_queue"("sectionId");

-- CreateIndex
CREATE INDEX "content_moderation_queue_status_idx" ON "public"."content_moderation_queue"("status");

-- CreateIndex
CREATE INDEX "content_moderation_queue_priority_idx" ON "public"."content_moderation_queue"("priority");

-- CreateIndex
CREATE INDEX "content_moderation_queue_assignedTo_idx" ON "public"."content_moderation_queue"("assignedTo");

-- CreateIndex
CREATE UNIQUE INDEX "validation_rules_name_key" ON "public"."validation_rules"("name");

-- CreateIndex
CREATE INDEX "validation_rules_type_idx" ON "public"."validation_rules"("type");

-- CreateIndex
CREATE INDEX "validation_rules_isActive_idx" ON "public"."validation_rules"("isActive");

-- CreateIndex
CREATE INDEX "quality_assessment_queue_workId_idx" ON "public"."quality_assessment_queue"("workId");

-- CreateIndex
CREATE INDEX "quality_assessment_queue_status_idx" ON "public"."quality_assessment_queue"("status");

-- CreateIndex
CREATE INDEX "quality_assessment_queue_priority_idx" ON "public"."quality_assessment_queue"("priority");

-- CreateIndex
CREATE INDEX "quality_assessment_queue_createdAt_idx" ON "public"."quality_assessment_queue"("createdAt");

-- CreateIndex
CREATE INDEX "quality_assessment_queue_retryAfter_idx" ON "public"."quality_assessment_queue"("retryAfter");

-- CreateIndex
CREATE INDEX "quality_assessments_workId_idx" ON "public"."quality_assessments"("workId");

-- CreateIndex
CREATE INDEX "quality_assessments_overallScore_idx" ON "public"."quality_assessments"("overallScore" DESC);

-- CreateIndex
CREATE INDEX "quality_assessments_qualityTier_idx" ON "public"."quality_assessments"("qualityTier");

-- CreateIndex
CREATE INDEX "quality_assessments_boostMultiplier_idx" ON "public"."quality_assessments"("boostMultiplier");

-- CreateIndex
CREATE INDEX "quality_assessments_createdAt_idx" ON "public"."quality_assessments"("createdAt");

-- CreateIndex
CREATE INDEX "quality_assessments_reviewedBy_idx" ON "public"."quality_assessments"("reviewedBy");

-- CreateIndex
CREATE UNIQUE INDEX "quality_assessments_workId_sectionId_key" ON "public"."quality_assessments"("workId", "sectionId");

-- CreateIndex
CREATE INDEX "llm_usage_logs_service_idx" ON "public"."llm_usage_logs"("service");

-- CreateIndex
CREATE INDEX "llm_usage_logs_model_idx" ON "public"."llm_usage_logs"("model");

-- CreateIndex
CREATE INDEX "llm_usage_logs_createdAt_idx" ON "public"."llm_usage_logs"("createdAt");

-- CreateIndex
CREATE INDEX "translations_workId_idx" ON "public"."translations"("workId");

-- CreateIndex
CREATE INDEX "translations_sectionId_idx" ON "public"."translations"("sectionId");

-- CreateIndex
CREATE INDEX "translations_language_idx" ON "public"."translations"("language");

-- CreateIndex
CREATE INDEX "translations_status_idx" ON "public"."translations"("status");

-- CreateIndex
CREATE INDEX "translations_translatorId_idx" ON "public"."translations"("translatorId");

-- CreateIndex
CREATE UNIQUE INDEX "translations_blockId_sentenceId_language_version_key" ON "public"."translations"("blockId", "sentenceId", "language", "version");

-- CreateIndex
CREATE INDEX "translation_suggestions_workId_idx" ON "public"."translation_suggestions"("workId");

-- CreateIndex
CREATE INDEX "translation_suggestions_sectionId_idx" ON "public"."translation_suggestions"("sectionId");

-- CreateIndex
CREATE INDEX "translation_suggestions_language_idx" ON "public"."translation_suggestions"("language");

-- CreateIndex
CREATE INDEX "translation_suggestions_status_idx" ON "public"."translation_suggestions"("status");

-- CreateIndex
CREATE INDEX "translation_suggestions_userId_idx" ON "public"."translation_suggestions"("userId");

-- CreateIndex
CREATE INDEX "translation_suggestions_fanTranslationId_idx" ON "public"."translation_suggestions"("fanTranslationId");

-- CreateIndex
CREATE INDEX "translation_suggestions_reviewedBy_idx" ON "public"."translation_suggestions"("reviewedBy");

-- CreateIndex
CREATE INDEX "translation_suggestions_translationId_idx" ON "public"."translation_suggestions"("translationId");

-- CreateIndex
CREATE UNIQUE INDEX "translator_profiles_userId_key" ON "public"."translator_profiles"("userId");

-- CreateIndex
CREATE INDEX "translator_profiles_trustLevel_idx" ON "public"."translator_profiles"("trustLevel");

-- CreateIndex
CREATE INDEX "edit_suggestions_workId_idx" ON "public"."edit_suggestions"("workId");

-- CreateIndex
CREATE INDEX "edit_suggestions_sectionId_idx" ON "public"."edit_suggestions"("sectionId");

-- CreateIndex
CREATE INDEX "edit_suggestions_status_idx" ON "public"."edit_suggestions"("status");

-- CreateIndex
CREATE INDEX "edit_suggestions_userId_idx" ON "public"."edit_suggestions"("userId");

-- CreateIndex
CREATE INDEX "edit_suggestions_reviewedBy_idx" ON "public"."edit_suggestions"("reviewedBy");

-- CreateIndex
CREATE INDEX "comments_workId_idx" ON "public"."comments"("workId");

-- CreateIndex
CREATE INDEX "comments_sectionId_idx" ON "public"."comments"("sectionId");

-- CreateIndex
CREATE INDEX "comments_userId_idx" ON "public"."comments"("userId");

-- CreateIndex
CREATE INDEX "comments_parentId_idx" ON "public"."comments"("parentId");

-- CreateIndex
CREATE INDEX "comments_createdAt_idx" ON "public"."comments"("createdAt");

-- CreateIndex
CREATE INDEX "comment_likes_userId_idx" ON "public"."comment_likes"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "comment_likes_commentId_userId_key" ON "public"."comment_likes"("commentId", "userId");

-- CreateIndex
CREATE INDEX "comment_reports_userId_idx" ON "public"."comment_reports"("userId");

-- CreateIndex
CREATE INDEX "comment_reports_commentId_idx" ON "public"."comment_reports"("commentId");

-- CreateIndex
CREATE INDEX "translation_votes_translationSuggestionId_idx" ON "public"."translation_votes"("translationSuggestionId");

-- CreateIndex
CREATE INDEX "translation_votes_userId_idx" ON "public"."translation_votes"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "translation_votes_translationSuggestionId_userId_key" ON "public"."translation_votes"("translationSuggestionId", "userId");

-- CreateIndex
CREATE INDEX "fan_translations_workId_languageCode_tier_idx" ON "public"."fan_translations"("workId", "languageCode", "tier");

-- CreateIndex
CREATE INDEX "fan_translations_qualityOverall_status_idx" ON "public"."fan_translations"("qualityOverall", "status");

-- CreateIndex
CREATE INDEX "fan_translations_translatorId_idx" ON "public"."fan_translations"("translatorId");

-- CreateIndex
CREATE UNIQUE INDEX "fan_translations_chapterId_languageCode_tier_key" ON "public"."fan_translations"("chapterId", "languageCode", "tier");

-- CreateIndex
CREATE INDEX "fan_audiobooks_workId_tier_idx" ON "public"."fan_audiobooks"("workId", "tier");

-- CreateIndex
CREATE INDEX "fan_audiobooks_narratorId_idx" ON "public"."fan_audiobooks"("narratorId");

-- CreateIndex
CREATE INDEX "fan_audiobooks_qualityOverall_status_idx" ON "public"."fan_audiobooks"("qualityOverall", "status");

-- CreateIndex
CREATE UNIQUE INDEX "fan_audiobooks_chapterId_tier_key" ON "public"."fan_audiobooks"("chapterId", "tier");

-- CreateIndex
CREATE INDEX "fan_content_votes_fanTranslationId_createdAt_idx" ON "public"."fan_content_votes"("fanTranslationId", "createdAt");

-- CreateIndex
CREATE INDEX "fan_content_votes_fanAudiobookId_createdAt_idx" ON "public"."fan_content_votes"("fanAudiobookId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "fan_content_votes_userId_fanTranslationId_key" ON "public"."fan_content_votes"("userId", "fanTranslationId");

-- CreateIndex
CREATE UNIQUE INDEX "fan_content_votes_userId_fanAudiobookId_key" ON "public"."fan_content_votes"("userId", "fanAudiobookId");

-- CreateIndex
CREATE UNIQUE INDEX "creator_fan_content_settings_creatorId_key" ON "public"."creator_fan_content_settings"("creatorId");

-- CreateIndex
CREATE INDEX "tier3_deals_creatorId_status_idx" ON "public"."tier3_deals"("creatorId", "status");

-- CreateIndex
CREATE INDEX "tier3_deals_contributorId_status_idx" ON "public"."tier3_deals"("contributorId", "status");

-- CreateIndex
CREATE INDEX "tier3_deals_workId_idx" ON "public"."tier3_deals"("workId");

-- CreateIndex
CREATE INDEX "series_authorId_idx" ON "public"."series"("authorId");

-- CreateIndex
CREATE INDEX "series_volumes_seriesId_orderIndex_idx" ON "public"."series_volumes"("seriesId", "orderIndex");

-- CreateIndex
CREATE INDEX "series_works_seriesId_orderIndex_idx" ON "public"."series_works"("seriesId", "orderIndex");

-- CreateIndex
CREATE INDEX "series_works_workId_idx" ON "public"."series_works"("workId");

-- CreateIndex
CREATE INDEX "series_works_volumeId_idx" ON "public"."series_works"("volumeId");

-- CreateIndex
CREATE UNIQUE INDEX "series_works_seriesId_workId_key" ON "public"."series_works"("seriesId", "workId");

-- CreateIndex
CREATE INDEX "work_collaborators_invitedBy_idx" ON "public"."work_collaborators"("invitedBy");

-- CreateIndex
CREATE INDEX "work_collaborators_userId_idx" ON "public"."work_collaborators"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "work_collaborators_workId_userId_key" ON "public"."work_collaborators"("workId", "userId");

-- CreateIndex
CREATE INDEX "collaboration_activity_userId_idx" ON "public"."collaboration_activity"("userId");

-- CreateIndex
CREATE INDEX "collaboration_activity_workId_idx" ON "public"."collaboration_activity"("workId");

-- CreateIndex
CREATE INDEX "notifications_userId_isRead_idx" ON "public"."notifications"("userId", "isRead");

-- CreateIndex
CREATE INDEX "contests_createdBy_idx" ON "public"."contests"("createdBy");

-- CreateIndex
CREATE INDEX "contest_entries_userId_idx" ON "public"."contest_entries"("userId");

-- CreateIndex
CREATE INDEX "contest_entries_workId_idx" ON "public"."contest_entries"("workId");

-- CreateIndex
CREATE UNIQUE INDEX "contest_entries_contestId_workId_key" ON "public"."contest_entries"("contestId", "workId");

-- CreateIndex
CREATE INDEX "work_ratings_userId_idx" ON "public"."work_ratings"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "work_ratings_workId_userId_key" ON "public"."work_ratings"("workId", "userId");

-- CreateIndex
CREATE INDEX "reading_lists_userId_idx" ON "public"."reading_lists"("userId");

-- CreateIndex
CREATE INDEX "reading_list_items_workId_idx" ON "public"."reading_list_items"("workId");

-- CreateIndex
CREATE UNIQUE INDEX "reading_list_items_readingListId_workId_key" ON "public"."reading_list_items"("readingListId", "workId");

-- CreateIndex
CREATE INDEX "ad_impressions_authorId_idx" ON "public"."ad_impressions"("authorId");

-- CreateIndex
CREATE INDEX "ad_impressions_userId_idx" ON "public"."ad_impressions"("userId");

-- CreateIndex
CREATE INDEX "ad_impressions_workId_sectionId_idx" ON "public"."ad_impressions"("workId", "sectionId");

-- CreateIndex
CREATE INDEX "ad_impressions_createdAt_idx" ON "public"."ad_impressions"("createdAt");

-- CreateIndex
CREATE INDEX "ad_impressions_settledAt_idx" ON "public"."ad_impressions"("settledAt");

-- CreateIndex
CREATE INDEX "revenue_splits_payeeAuthorId_createdAt_idx" ON "public"."revenue_splits"("payeeAuthorId", "createdAt");

-- CreateIndex
CREATE INDEX "revenue_splits_payeeUserId_createdAt_idx" ON "public"."revenue_splits"("payeeUserId", "createdAt");

-- CreateIndex
CREATE INDEX "revenue_splits_workId_createdAt_idx" ON "public"."revenue_splits"("workId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "revenue_splits_impressionId_payeeUserId_role_key" ON "public"."revenue_splits"("impressionId", "payeeUserId", "role");

-- CreateIndex
CREATE UNIQUE INDEX "tips_stripeSessionId_key" ON "public"."tips"("stripeSessionId");

-- CreateIndex
CREATE INDEX "tips_toAuthorId_createdAt_idx" ON "public"."tips"("toAuthorId", "createdAt");

-- CreateIndex
CREATE INDEX "tips_fromUserId_idx" ON "public"."tips"("fromUserId");

-- CreateIndex
CREATE INDEX "tips_status_idx" ON "public"."tips"("status");

-- CreateIndex
CREATE UNIQUE INDEX "author_earnings_authorId_key" ON "public"."author_earnings"("authorId");

-- CreateIndex
CREATE UNIQUE INDEX "author_earnings_authorId_id_key" ON "public"."author_earnings"("authorId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "payouts_idempotencyKey_key" ON "public"."payouts"("idempotencyKey");

-- CreateIndex
CREATE INDEX "payouts_authorId_idx" ON "public"."payouts"("authorId");

-- CreateIndex
CREATE INDEX "payouts_status_idx" ON "public"."payouts"("status");

-- CreateIndex
CREATE INDEX "payouts_earningsId_idx" ON "public"."payouts"("earningsId");

-- CreateIndex
CREATE INDEX "payouts_processedById_idx" ON "public"."payouts"("processedById");

-- CreateIndex
CREATE INDEX "payouts_requestedById_idx" ON "public"."payouts"("requestedById");

-- CreateIndex
CREATE UNIQUE INDEX "stripe_event_logs_eventId_key" ON "public"."stripe_event_logs"("eventId");

-- CreateIndex
CREATE INDEX "stripe_event_logs_eventType_idx" ON "public"."stripe_event_logs"("eventType");

-- CreateIndex
CREATE INDEX "stripe_event_logs_status_idx" ON "public"."stripe_event_logs"("status");

-- CreateIndex
CREATE INDEX "stripe_event_logs_createdAt_idx" ON "public"."stripe_event_logs"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "premium_revenue_stripeInvoiceId_key" ON "public"."premium_revenue"("stripeInvoiceId");

-- CreateIndex
CREATE INDEX "premium_revenue_periodMonth_idx" ON "public"."premium_revenue"("periodMonth");

-- CreateIndex
CREATE UNIQUE INDEX "premium_pool_runs_month_key" ON "public"."premium_pool_runs"("month");

-- CreateIndex
CREATE INDEX "premium_pool_distributions_authorId_createdAt_idx" ON "public"."premium_pool_distributions"("authorId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "premium_pool_distributions_month_authorId_key" ON "public"."premium_pool_distributions"("month", "authorId");

-- CreateIndex
CREATE INDEX "content_reports_reviewedBy_idx" ON "public"."content_reports"("reviewedBy");

-- CreateIndex
CREATE INDEX "content_reports_targetType_targetId_idx" ON "public"."content_reports"("targetType", "targetId");

-- CreateIndex
CREATE INDEX "content_reports_reportedBy_idx" ON "public"."content_reports"("reportedBy");

-- CreateIndex
CREATE INDEX "content_reports_status_idx" ON "public"."content_reports"("status");

-- CreateIndex
CREATE INDEX "site_settings_updatedBy_idx" ON "public"."site_settings"("updatedBy");

-- CreateIndex
CREATE INDEX "chapter_reactions_sectionId_idx" ON "public"."chapter_reactions"("sectionId");

-- CreateIndex
CREATE INDEX "chapter_reactions_userId_idx" ON "public"."chapter_reactions"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "chapter_reactions_userId_sectionId_emoji_key" ON "public"."chapter_reactions"("userId", "sectionId", "emoji");

-- CreateIndex
CREATE UNIQUE INDEX "community_links_slug_key" ON "public"."community_links"("slug");

-- CreateIndex
CREATE INDEX "community_links_createdBy_idx" ON "public"."community_links"("createdBy");

-- CreateIndex
CREATE UNIQUE INDEX "achievements_key_key" ON "public"."achievements"("key");

-- CreateIndex
CREATE INDEX "user_achievements_achievementId_idx" ON "public"."user_achievements"("achievementId");

-- CreateIndex
CREATE UNIQUE INDEX "user_achievements_userId_achievementId_key" ON "public"."user_achievements"("userId", "achievementId");

-- CreateIndex
CREATE INDEX "points_ledger_userId_eventType_idx" ON "public"."points_ledger"("userId", "eventType");

-- CreateIndex
CREATE UNIQUE INDEX "level_tiers_level_key" ON "public"."level_tiers"("level");

-- CreateIndex
CREATE UNIQUE INDEX "living_worlds_slug_key" ON "public"."living_worlds"("slug");

-- CreateIndex
CREATE INDEX "living_worlds_founderId_idx" ON "public"."living_worlds"("founderId");

-- CreateIndex
CREATE INDEX "canon_entries_worldId_entryType_idx" ON "public"."canon_entries"("worldId", "entryType");

-- CreateIndex
CREATE INDEX "canon_entries_worldId_status_idx" ON "public"."canon_entries"("worldId", "status");

-- CreateIndex
CREATE INDEX "canon_entries_createdById_idx" ON "public"."canon_entries"("createdById");

-- CreateIndex
CREATE INDEX "canon_entries_sourceSectionId_idx" ON "public"."canon_entries"("sourceSectionId");

-- CreateIndex
CREATE INDEX "canon_entries_sourceWorkId_idx" ON "public"."canon_entries"("sourceWorkId");

-- CreateIndex
CREATE INDEX "canon_characters_worldId_idx" ON "public"."canon_characters"("worldId");

-- CreateIndex
CREATE INDEX "canon_characters_createdById_idx" ON "public"."canon_characters"("createdById");

-- CreateIndex
CREATE INDEX "canon_characters_firstAppearanceWorkId_idx" ON "public"."canon_characters"("firstAppearanceWorkId");

-- CreateIndex
CREATE INDEX "canon_characters_firstAppearanceSectionId_idx" ON "public"."canon_characters"("firstAppearanceSectionId");

-- CreateIndex
CREATE UNIQUE INDEX "canon_characters_worldId_name_key" ON "public"."canon_characters"("worldId", "name");

-- CreateIndex
CREATE INDEX "lore_contradiction_flags_worldId_status_idx" ON "public"."lore_contradiction_flags"("worldId", "status");

-- CreateIndex
CREATE INDEX "lore_contradiction_flags_canonEntryId_idx" ON "public"."lore_contradiction_flags"("canonEntryId");

-- CreateIndex
CREATE INDEX "lore_contradiction_flags_sourceWorkId_idx" ON "public"."lore_contradiction_flags"("sourceWorkId");

-- CreateIndex
CREATE INDEX "lore_contradiction_flags_sourceSectionId_idx" ON "public"."lore_contradiction_flags"("sourceSectionId");

-- CreateIndex
CREATE INDEX "lore_contradiction_flags_resolvedById_idx" ON "public"."lore_contradiction_flags"("resolvedById");

-- CreateIndex
CREATE INDEX "world_council_members_userId_idx" ON "public"."world_council_members"("userId");

-- CreateIndex
CREATE INDEX "world_council_votes_worldId_targetType_targetId_idx" ON "public"."world_council_votes"("worldId", "targetType", "targetId");

-- CreateIndex
CREATE INDEX "world_council_votes_voterId_idx" ON "public"."world_council_votes"("voterId");

-- CreateIndex
CREATE UNIQUE INDEX "world_council_votes_worldId_voterId_targetType_targetId_key" ON "public"."world_council_votes"("worldId", "voterId", "targetType", "targetId");

-- CreateIndex
CREATE INDEX "trending_metrics_trendingScore_idx" ON "public"."trending_metrics"("trendingScore" DESC);

-- CreateIndex
CREATE INDEX "trending_metrics_velocity24h_idx" ON "public"."trending_metrics"("velocity24h" DESC);

-- AddForeignKey
ALTER TABLE "public"."authors" ADD CONSTRAINT "authors_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."authors" ADD CONSTRAINT "authors_featuredWorkId_fkey" FOREIGN KEY ("featuredWorkId") REFERENCES "public"."works"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."profile_blocks" ADD CONSTRAINT "profile_blocks_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "public"."authors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."works" ADD CONSTRAINT "works_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "public"."authors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."works" ADD CONSTRAINT "works_livingWorldId_fkey" FOREIGN KEY ("livingWorldId") REFERENCES "public"."living_worlds"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."works" ADD CONSTRAINT "works_promotedWorkId_fkey" FOREIGN KEY ("promotedWorkId") REFERENCES "public"."works"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."works" ADD CONSTRAINT "works_officialAudiobookId_fkey" FOREIGN KEY ("officialAudiobookId") REFERENCES "public"."fan_audiobooks"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."sections" ADD CONSTRAINT "sections_defaultAudiobookId_fkey" FOREIGN KEY ("defaultAudiobookId") REFERENCES "public"."fan_audiobooks"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."sections" ADD CONSTRAINT "sections_workId_fkey" FOREIGN KEY ("workId") REFERENCES "public"."works"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."section_versions" ADD CONSTRAINT "section_versions_workId_sectionId_fkey" FOREIGN KEY ("workId", "sectionId") REFERENCES "public"."sections"("workId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."section_versions" ADD CONSTRAINT "section_versions_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."section_versions" ADD CONSTRAINT "section_versions_suggestionId_fkey" FOREIGN KEY ("suggestionId") REFERENCES "public"."edit_suggestions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."section_presence" ADD CONSTRAINT "section_presence_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "public"."sections"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."section_presence" ADD CONSTRAINT "section_presence_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."section_locks" ADD CONSTRAINT "section_locks_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "public"."sections"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."section_locks" ADD CONSTRAINT "section_locks_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."subscriptions" ADD CONSTRAINT "subscriptions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."subscriptions" ADD CONSTRAINT "subscriptions_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "public"."authors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."likes" ADD CONSTRAINT "likes_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."likes" ADD CONSTRAINT "likes_workId_fkey" FOREIGN KEY ("workId") REFERENCES "public"."works"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."bookmarks" ADD CONSTRAINT "bookmarks_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."bookmarks" ADD CONSTRAINT "bookmarks_workId_fkey" FOREIGN KEY ("workId") REFERENCES "public"."works"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."reading_history" ADD CONSTRAINT "reading_history_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."reading_history" ADD CONSTRAINT "reading_history_workId_fkey" FOREIGN KEY ("workId") REFERENCES "public"."works"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."reading_history" ADD CONSTRAINT "reading_history_workId_sectionId_fkey" FOREIGN KEY ("workId", "sectionId") REFERENCES "public"."sections"("workId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."glossary_entries" ADD CONSTRAINT "glossary_entries_workId_fkey" FOREIGN KEY ("workId") REFERENCES "public"."works"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."glossary_definition_versions" ADD CONSTRAINT "glossary_definition_versions_glossaryEntryId_fkey" FOREIGN KEY ("glossaryEntryId") REFERENCES "public"."glossary_entries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."character_profiles" ADD CONSTRAINT "character_profiles_workId_fkey" FOREIGN KEY ("workId") REFERENCES "public"."works"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."character_relationships" ADD CONSTRAINT "character_relationships_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "public"."character_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."character_relationships" ADD CONSTRAINT "character_relationships_relatedCharacterId_fkey" FOREIGN KEY ("relatedCharacterId") REFERENCES "public"."character_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."character_versions" ADD CONSTRAINT "character_versions_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "public"."character_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."image_submissions" ADD CONSTRAINT "image_submissions_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "public"."character_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."image_submissions" ADD CONSTRAINT "image_submissions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."image_submissions" ADD CONSTRAINT "image_submissions_reviewedBy_fkey" FOREIGN KEY ("reviewedBy") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."images" ADD CONSTRAINT "images_uploadedBy_fkey" FOREIGN KEY ("uploadedBy") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."images" ADD CONSTRAINT "images_moderatedBy_fkey" FOREIGN KEY ("moderatedBy") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."user_signals" ADD CONSTRAINT "user_signals_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."user_signals" ADD CONSTRAINT "user_signals_workId_fkey" FOREIGN KEY ("workId") REFERENCES "public"."works"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."user_signals" ADD CONSTRAINT "user_signals_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "public"."authors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."user_signals" ADD CONSTRAINT "user_signals_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "public"."reading_sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."user_profiles" ADD CONSTRAINT "user_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."reading_sessions" ADD CONSTRAINT "reading_sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."reading_sessions" ADD CONSTRAINT "reading_sessions_workId_fkey" FOREIGN KEY ("workId") REFERENCES "public"."works"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."reading_sessions" ADD CONSTRAINT "reading_sessions_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "public"."sections"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."content_similarity" ADD CONSTRAINT "content_similarity_workId1_fkey" FOREIGN KEY ("workId1") REFERENCES "public"."works"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."content_similarity" ADD CONSTRAINT "content_similarity_workId2_fkey" FOREIGN KEY ("workId2") REFERENCES "public"."works"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."work_semantic_profiles" ADD CONSTRAINT "work_semantic_profiles_workId_fkey" FOREIGN KEY ("workId") REFERENCES "public"."works"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."author_recommendations" ADD CONSTRAINT "author_recommendations_workId_fkey" FOREIGN KEY ("workId") REFERENCES "public"."works"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."author_recommendations" ADD CONSTRAINT "author_recommendations_recommendedWorkId_fkey" FOREIGN KEY ("recommendedWorkId") REFERENCES "public"."works"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ad_placements" ADD CONSTRAINT "ad_placements_workId_fkey" FOREIGN KEY ("workId") REFERENCES "public"."works"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ad_placements" ADD CONSTRAINT "ad_placements_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "public"."sections"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ad_placements" ADD CONSTRAINT "ad_placements_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "public"."users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ad_placement_metrics" ADD CONSTRAINT "ad_placement_metrics_placementId_fkey" FOREIGN KEY ("placementId") REFERENCES "public"."ad_placements"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."creator_recommendations" ADD CONSTRAINT "creator_recommendations_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."creator_recommendations" ADD CONSTRAINT "creator_recommendations_recommendedWorkId_fkey" FOREIGN KEY ("recommendedWorkId") REFERENCES "public"."works"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."creator_recommendations" ADD CONSTRAINT "creator_recommendations_recommendedAuthorId_fkey" FOREIGN KEY ("recommendedAuthorId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."default_ad_configs" ADD CONSTRAINT "default_ad_configs_workId_fkey" FOREIGN KEY ("workId") REFERENCES "public"."works"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."content_validations" ADD CONSTRAINT "content_validations_workId_fkey" FOREIGN KEY ("workId") REFERENCES "public"."works"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."content_validations" ADD CONSTRAINT "content_validations_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "public"."sections"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."content_validations" ADD CONSTRAINT "content_validations_reviewedBy_fkey" FOREIGN KEY ("reviewedBy") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."content_moderation_queue" ADD CONSTRAINT "content_moderation_queue_workId_fkey" FOREIGN KEY ("workId") REFERENCES "public"."works"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."content_moderation_queue" ADD CONSTRAINT "content_moderation_queue_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "public"."sections"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."content_moderation_queue" ADD CONSTRAINT "content_moderation_queue_assignedTo_fkey" FOREIGN KEY ("assignedTo") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."quality_assessment_queue" ADD CONSTRAINT "quality_assessment_queue_workId_sectionId_fkey" FOREIGN KEY ("workId", "sectionId") REFERENCES "public"."sections"("workId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."quality_assessments" ADD CONSTRAINT "quality_assessments_workId_sectionId_fkey" FOREIGN KEY ("workId", "sectionId") REFERENCES "public"."sections"("workId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."quality_assessments" ADD CONSTRAINT "quality_assessments_reviewedBy_fkey" FOREIGN KEY ("reviewedBy") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."translations" ADD CONSTRAINT "translations_workId_sectionId_fkey" FOREIGN KEY ("workId", "sectionId") REFERENCES "public"."sections"("workId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."translations" ADD CONSTRAINT "translations_translatorId_fkey" FOREIGN KEY ("translatorId") REFERENCES "public"."translator_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."translation_suggestions" ADD CONSTRAINT "translation_suggestions_translationId_fkey" FOREIGN KEY ("translationId") REFERENCES "public"."translations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."translation_suggestions" ADD CONSTRAINT "translation_suggestions_fanTranslationId_fkey" FOREIGN KEY ("fanTranslationId") REFERENCES "public"."fan_translations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."translation_suggestions" ADD CONSTRAINT "translation_suggestions_workId_sectionId_fkey" FOREIGN KEY ("workId", "sectionId") REFERENCES "public"."sections"("workId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."translation_suggestions" ADD CONSTRAINT "translation_suggestions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."translation_suggestions" ADD CONSTRAINT "translation_suggestions_reviewedBy_fkey" FOREIGN KEY ("reviewedBy") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."translator_profiles" ADD CONSTRAINT "translator_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."edit_suggestions" ADD CONSTRAINT "edit_suggestions_workId_sectionId_fkey" FOREIGN KEY ("workId", "sectionId") REFERENCES "public"."sections"("workId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."edit_suggestions" ADD CONSTRAINT "edit_suggestions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."edit_suggestions" ADD CONSTRAINT "edit_suggestions_reviewedBy_fkey" FOREIGN KEY ("reviewedBy") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."comments" ADD CONSTRAINT "comments_workId_fkey" FOREIGN KEY ("workId") REFERENCES "public"."works"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."comments" ADD CONSTRAINT "comments_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "public"."sections"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."comments" ADD CONSTRAINT "comments_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."comments" ADD CONSTRAINT "comments_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "public"."comments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."comment_likes" ADD CONSTRAINT "comment_likes_commentId_fkey" FOREIGN KEY ("commentId") REFERENCES "public"."comments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."comment_likes" ADD CONSTRAINT "comment_likes_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."comment_reports" ADD CONSTRAINT "comment_reports_commentId_fkey" FOREIGN KEY ("commentId") REFERENCES "public"."comments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."comment_reports" ADD CONSTRAINT "comment_reports_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."translation_votes" ADD CONSTRAINT "translation_votes_translationSuggestionId_fkey" FOREIGN KEY ("translationSuggestionId") REFERENCES "public"."translation_suggestions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."translation_votes" ADD CONSTRAINT "translation_votes_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."fan_translations" ADD CONSTRAINT "fan_translations_workId_chapterId_fkey" FOREIGN KEY ("workId", "chapterId") REFERENCES "public"."sections"("workId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."fan_translations" ADD CONSTRAINT "fan_translations_translatorId_fkey" FOREIGN KEY ("translatorId") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."fan_audiobooks" ADD CONSTRAINT "fan_audiobooks_workId_chapterId_fkey" FOREIGN KEY ("workId", "chapterId") REFERENCES "public"."sections"("workId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."fan_audiobooks" ADD CONSTRAINT "fan_audiobooks_narratorId_fkey" FOREIGN KEY ("narratorId") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."fan_content_votes" ADD CONSTRAINT "fan_content_votes_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."fan_content_votes" ADD CONSTRAINT "fan_content_votes_fanTranslationId_fkey" FOREIGN KEY ("fanTranslationId") REFERENCES "public"."fan_translations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."fan_content_votes" ADD CONSTRAINT "fan_content_votes_fanAudiobookId_fkey" FOREIGN KEY ("fanAudiobookId") REFERENCES "public"."fan_audiobooks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."creator_fan_content_settings" ADD CONSTRAINT "creator_fan_content_settings_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "public"."authors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."tier3_deals" ADD CONSTRAINT "tier3_deals_workId_fkey" FOREIGN KEY ("workId") REFERENCES "public"."works"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."tier3_deals" ADD CONSTRAINT "tier3_deals_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "public"."authors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."tier3_deals" ADD CONSTRAINT "tier3_deals_contributorId_fkey" FOREIGN KEY ("contributorId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."series" ADD CONSTRAINT "series_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "public"."authors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."series_volumes" ADD CONSTRAINT "series_volumes_seriesId_fkey" FOREIGN KEY ("seriesId") REFERENCES "public"."series"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."series_works" ADD CONSTRAINT "series_works_seriesId_fkey" FOREIGN KEY ("seriesId") REFERENCES "public"."series"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."series_works" ADD CONSTRAINT "series_works_workId_fkey" FOREIGN KEY ("workId") REFERENCES "public"."works"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."series_works" ADD CONSTRAINT "series_works_volumeId_fkey" FOREIGN KEY ("volumeId") REFERENCES "public"."series_volumes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."work_collaborators" ADD CONSTRAINT "work_collaborators_workId_fkey" FOREIGN KEY ("workId") REFERENCES "public"."works"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."work_collaborators" ADD CONSTRAINT "work_collaborators_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."work_collaborators" ADD CONSTRAINT "work_collaborators_invitedBy_fkey" FOREIGN KEY ("invitedBy") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."collaboration_activity" ADD CONSTRAINT "collaboration_activity_workId_fkey" FOREIGN KEY ("workId") REFERENCES "public"."works"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."collaboration_activity" ADD CONSTRAINT "collaboration_activity_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."notifications" ADD CONSTRAINT "notifications_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."contests" ADD CONSTRAINT "contests_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."contest_entries" ADD CONSTRAINT "contest_entries_contestId_fkey" FOREIGN KEY ("contestId") REFERENCES "public"."contests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."contest_entries" ADD CONSTRAINT "contest_entries_workId_fkey" FOREIGN KEY ("workId") REFERENCES "public"."works"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."contest_entries" ADD CONSTRAINT "contest_entries_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."work_ratings" ADD CONSTRAINT "work_ratings_workId_fkey" FOREIGN KEY ("workId") REFERENCES "public"."works"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."work_ratings" ADD CONSTRAINT "work_ratings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."reading_lists" ADD CONSTRAINT "reading_lists_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."reading_list_items" ADD CONSTRAINT "reading_list_items_readingListId_fkey" FOREIGN KEY ("readingListId") REFERENCES "public"."reading_lists"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."reading_list_items" ADD CONSTRAINT "reading_list_items_workId_fkey" FOREIGN KEY ("workId") REFERENCES "public"."works"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ad_impressions" ADD CONSTRAINT "ad_impressions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ad_impressions" ADD CONSTRAINT "ad_impressions_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "public"."authors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ad_impressions" ADD CONSTRAINT "ad_impressions_workId_fkey" FOREIGN KEY ("workId") REFERENCES "public"."works"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ad_impressions" ADD CONSTRAINT "ad_impressions_workId_sectionId_fkey" FOREIGN KEY ("workId", "sectionId") REFERENCES "public"."sections"("workId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."revenue_splits" ADD CONSTRAINT "revenue_splits_impressionId_fkey" FOREIGN KEY ("impressionId") REFERENCES "public"."ad_impressions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."revenue_splits" ADD CONSTRAINT "revenue_splits_payeeUserId_fkey" FOREIGN KEY ("payeeUserId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."revenue_splits" ADD CONSTRAINT "revenue_splits_payeeAuthorId_fkey" FOREIGN KEY ("payeeAuthorId") REFERENCES "public"."authors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."tips" ADD CONSTRAINT "tips_fromUserId_fkey" FOREIGN KEY ("fromUserId") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."tips" ADD CONSTRAINT "tips_toAuthorId_fkey" FOREIGN KEY ("toAuthorId") REFERENCES "public"."authors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."tips" ADD CONSTRAINT "tips_workId_fkey" FOREIGN KEY ("workId") REFERENCES "public"."works"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."author_earnings" ADD CONSTRAINT "author_earnings_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "public"."authors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."payouts" ADD CONSTRAINT "payouts_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "public"."authors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."payouts" ADD CONSTRAINT "payouts_earningsId_fkey" FOREIGN KEY ("earningsId") REFERENCES "public"."author_earnings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."payouts" ADD CONSTRAINT "payouts_authorId_earningsId_fkey" FOREIGN KEY ("authorId", "earningsId") REFERENCES "public"."author_earnings"("authorId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."payouts" ADD CONSTRAINT "payouts_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."payouts" ADD CONSTRAINT "payouts_processedById_fkey" FOREIGN KEY ("processedById") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."premium_pool_distributions" ADD CONSTRAINT "premium_pool_distributions_runId_fkey" FOREIGN KEY ("runId") REFERENCES "public"."premium_pool_runs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."premium_pool_distributions" ADD CONSTRAINT "premium_pool_distributions_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "public"."authors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."content_reports" ADD CONSTRAINT "content_reports_reportedBy_fkey" FOREIGN KEY ("reportedBy") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."content_reports" ADD CONSTRAINT "content_reports_reviewedBy_fkey" FOREIGN KEY ("reviewedBy") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."site_settings" ADD CONSTRAINT "site_settings_updatedBy_fkey" FOREIGN KEY ("updatedBy") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."chapter_reactions" ADD CONSTRAINT "chapter_reactions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."chapter_reactions" ADD CONSTRAINT "chapter_reactions_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "public"."sections"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."community_links" ADD CONSTRAINT "community_links_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."user_achievements" ADD CONSTRAINT "user_achievements_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."user_achievements" ADD CONSTRAINT "user_achievements_achievementId_fkey" FOREIGN KEY ("achievementId") REFERENCES "public"."achievements"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."points_ledger" ADD CONSTRAINT "points_ledger_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."living_worlds" ADD CONSTRAINT "living_worlds_founderId_fkey" FOREIGN KEY ("founderId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."canon_entries" ADD CONSTRAINT "canon_entries_worldId_fkey" FOREIGN KEY ("worldId") REFERENCES "public"."living_worlds"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."canon_entries" ADD CONSTRAINT "canon_entries_sourceWorkId_fkey" FOREIGN KEY ("sourceWorkId") REFERENCES "public"."works"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."canon_entries" ADD CONSTRAINT "canon_entries_sourceSectionId_fkey" FOREIGN KEY ("sourceSectionId") REFERENCES "public"."sections"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."canon_entries" ADD CONSTRAINT "canon_entries_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."canon_characters" ADD CONSTRAINT "canon_characters_worldId_fkey" FOREIGN KEY ("worldId") REFERENCES "public"."living_worlds"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."canon_characters" ADD CONSTRAINT "canon_characters_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."canon_characters" ADD CONSTRAINT "canon_characters_firstAppearanceWorkId_fkey" FOREIGN KEY ("firstAppearanceWorkId") REFERENCES "public"."works"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."canon_characters" ADD CONSTRAINT "canon_characters_firstAppearanceSectionId_fkey" FOREIGN KEY ("firstAppearanceSectionId") REFERENCES "public"."sections"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."lore_contradiction_flags" ADD CONSTRAINT "lore_contradiction_flags_worldId_fkey" FOREIGN KEY ("worldId") REFERENCES "public"."living_worlds"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."lore_contradiction_flags" ADD CONSTRAINT "lore_contradiction_flags_canonEntryId_fkey" FOREIGN KEY ("canonEntryId") REFERENCES "public"."canon_entries"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."lore_contradiction_flags" ADD CONSTRAINT "lore_contradiction_flags_sourceWorkId_fkey" FOREIGN KEY ("sourceWorkId") REFERENCES "public"."works"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."lore_contradiction_flags" ADD CONSTRAINT "lore_contradiction_flags_sourceSectionId_fkey" FOREIGN KEY ("sourceSectionId") REFERENCES "public"."sections"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."lore_contradiction_flags" ADD CONSTRAINT "lore_contradiction_flags_resolvedById_fkey" FOREIGN KEY ("resolvedById") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."world_council_members" ADD CONSTRAINT "world_council_members_worldId_fkey" FOREIGN KEY ("worldId") REFERENCES "public"."living_worlds"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."world_council_members" ADD CONSTRAINT "world_council_members_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."world_council_votes" ADD CONSTRAINT "world_council_votes_worldId_fkey" FOREIGN KEY ("worldId") REFERENCES "public"."living_worlds"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."world_council_votes" ADD CONSTRAINT "world_council_votes_voterId_fkey" FOREIGN KEY ("voterId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."trending_metrics" ADD CONSTRAINT "trending_metrics_workId_fkey" FOREIGN KEY ("workId") REFERENCES "public"."works"("id") ON DELETE CASCADE ON UPDATE CASCADE;

