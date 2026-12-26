-- Retention roll-ups + detach revenue_splits from ad_impressions so the money
-- ledger survives pruning of raw impression rows.
-- Applied by /api/cron/retention (rolls up first, then deletes raw rows).

ALTER TABLE "public"."revenue_splits" DROP CONSTRAINT "revenue_splits_impressionId_fkey";
ALTER TABLE "public"."revenue_splits" ALTER COLUMN "impressionId" DROP NOT NULL;
ALTER TABLE "public"."revenue_splits" ADD CONSTRAINT "revenue_splits_impressionId_fkey" FOREIGN KEY ("impressionId") REFERENCES "public"."ad_impressions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "public"."ad_daily_rollups" (
    "day" TIMESTAMP(3) NOT NULL,
    "workId" TEXT NOT NULL,
    "language" TEXT NOT NULL DEFAULT 'en',
    "impressions" INTEGER NOT NULL DEFAULT 0,
    "clicks" INTEGER NOT NULL DEFAULT 0,
    "revenue" DOUBLE PRECISION NOT NULL DEFAULT 0,
    CONSTRAINT "ad_daily_rollups_pkey" PRIMARY KEY ("day","workId","language")
);

CREATE TABLE "public"."reading_daily_rollups" (
    "day" TIMESTAMP(3) NOT NULL,
    "userId" TEXT NOT NULL,
    "workId" TEXT NOT NULL,
    "sessions" INTEGER NOT NULL DEFAULT 0,
    "durationSeconds" INTEGER NOT NULL DEFAULT 0,
    "wordsRead" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "reading_daily_rollups_pkey" PRIMARY KEY ("day","userId","workId")
);

CREATE INDEX "ad_daily_rollups_workId_day_idx" ON "public"."ad_daily_rollups"("workId", "day");
CREATE INDEX "reading_daily_rollups_userId_day_idx" ON "public"."reading_daily_rollups"("userId", "day");
CREATE INDEX "reading_daily_rollups_workId_day_idx" ON "public"."reading_daily_rollups"("workId", "day");
