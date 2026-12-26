-- Living World v1: world rules + join requests
ALTER TABLE "public"."living_worlds"
  ADD COLUMN "openForRequests" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "maxChapterChars" INTEGER NOT NULL DEFAULT 15000,
  ADD COLUMN "minChapterChars" INTEGER NOT NULL DEFAULT 1500,
  ADD COLUMN "maxChaptersPerWeek" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN "maxWorksPerWriter" INTEGER NOT NULL DEFAULT 2;

CREATE TABLE "public"."world_join_requests" (
    "id" TEXT NOT NULL,
    "worldId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "workId" TEXT,
    "message" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "reviewNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "world_join_requests_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "world_join_requests_worldId_status_idx" ON "public"."world_join_requests"("worldId", "status");
CREATE INDEX "world_join_requests_userId_idx" ON "public"."world_join_requests"("userId");
CREATE INDEX "world_join_requests_workId_idx" ON "public"."world_join_requests"("workId");

ALTER TABLE "public"."world_join_requests" ADD CONSTRAINT "world_join_requests_worldId_fkey" FOREIGN KEY ("worldId") REFERENCES "public"."living_worlds"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "public"."world_join_requests" ADD CONSTRAINT "world_join_requests_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "public"."world_join_requests" ADD CONSTRAINT "world_join_requests_workId_fkey" FOREIGN KEY ("workId") REFERENCES "public"."works"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "public"."world_join_requests" ADD CONSTRAINT "world_join_requests_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
