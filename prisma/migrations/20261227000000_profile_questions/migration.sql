-- Profile FAQ: reader-submitted questions for the Author FAQ profile block
CREATE TABLE "profile_questions" (
    "id" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "userId" TEXT,
    "askerName" TEXT,
    "question" TEXT NOT NULL,
    "answer" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "answeredAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "profile_questions_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "profile_questions_authorId_status_idx" ON "profile_questions"("authorId", "status");
CREATE INDEX "profile_questions_userId_idx" ON "profile_questions"("userId");

ALTER TABLE "profile_questions" ADD CONSTRAINT "profile_questions_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "authors"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "profile_questions" ADD CONSTRAINT "profile_questions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
