/**
 * Author Credibility Scoring System
 *
 * Equivalent to X's "TweepCred" — a reputation score (0-100) computed per author
 * from reader behavior signals. Recalculated daily, used as a ranking multiplier.
 *
 * Design principle: credibility is earned by readers finishing and returning to
 * your work, not by raw popularity. A small author with 90% completion rate
 * should outrank a large author with 5% completion rate.
 *
 * Signals (equally weighted):
 *   1. Completion Rate    — % of readers who started a work and finished it
 *   2. Reader Return Rate — % of readers who came back for a second session
 *   3. Comment Health     — comments per chapter + author reply ratio
 *   4. Reader Retention   — avg consecutive chapters per reader (stickiness)
 *   5. Publishing Consistency — time between chapter publishes (regularity)
 *
 * Minimum thresholds prevent noise:
 *   - MIN_READERS: 5 unique readers before we compute credibility
 *   - MIN_CHAPTERS: 3 published chapters before we trust the data
 *   - Only published/ongoing/completed works are counted
 */

import { prisma } from '@/lib/database/PrismaService'

// ─── Configuration ──────────────────────────────────────────────────────────

const MIN_READERS = 5
const MIN_CHAPTERS = 3
const COMPLETION_WEIGHT = 0.30
const RETURN_WEIGHT = 0.25
const COMMENT_WEIGHT = 0.25
const RETENTION_WEIGHT = 0.10
const CONSISTENCY_WEIGHT = 0.10

export interface AuthorCredibilityScore {
  authorId: string
  score: number              // 0-100
  signals: {
    completionRate: number   // 0-1
    returnRate: number       // 0-1
    commentHealth: number    // 0-1 (comments per chapter + reply ratio)
    readerRetention: number  // 0-1 (avg consecutive chapters per reader)
    publishingConsistency: number // 0-1 (regularity score)
  }
  totalReaders: number
  totalWorks: number
  computedAt: Date
}

// ─── Main Computation ───────────────────────────────────────────────────────

/**
 * Compute credibility score for a single author.
 * Returns null if the author doesn't meet minimum thresholds.
 */
export async function computeAuthorCredibility(
  authorId: string,
): Promise<AuthorCredibilityScore | null> {
  // Only count published works (not drafts)
  const works = await prisma.work.findMany({
    where: {
      authorId,
      status: { in: ['published', 'ongoing', 'completed', 'hiatus'] },
    },
    select: { id: true, status: true },
  })

  if (works.length === 0) return null

  const workIds = works.map(w => w.id)

  // Count total chapters
  const chapterCount = await prisma.section.count({
    where: { workId: { in: workIds }, status: 'published' },
  })

  if (chapterCount < MIN_CHAPTERS) return null

  // ── 1. Completion Rate ──────────────────────────────────────────────
  // What fraction of readers who started a work also have "finished" signals?
  const readers = await prisma.readingSession.groupBy({
    by: ['userId'],
    where: { workId: { in: workIds }, durationSeconds: { gte: 30 } },
  })
  const readerIds = readers.map(r => r.userId)

  if (readerIds.length < MIN_READERS) return null

  // Find readers who completed at least one work
  const completers = await prisma.userSignal.groupBy({
    by: ['userId'],
    where: {
      userId: { in: readerIds },
      workId: { in: workIds },
      signalType: 'work_complete',
    },
  })
  const completerIds = new Set(completers.map(c => c.userId))
  const completionRate = completerIds.size / readerIds.length

  // ── 2. Reader Return Rate ───────────────────────────────────────────
  // Readers with 2+ distinct session days
  const sessions = await prisma.readingSession.findMany({
    where: { userId: { in: readerIds }, workId: { in: workIds } },
    select: { userId: true, sessionStart: true },
  })

  // Group sessions by user, count unique days
  const userDays = new Map<string, Set<string>>()
  for (const s of sessions) {
    if (!userDays.has(s.userId)) userDays.set(s.userId, new Set())
    userDays.get(s.userId)!.add(s.sessionStart.toISOString().slice(0, 10))
  }

  let returners = 0
  for (const [, days] of userDays) {
    if (days.size >= 2) returners++
  }
  const returnRate = returners / readerIds.length

  // ── 3. Comment Health ───────────────────────────────────────────────
  // Comments per chapter + author reply ratio
  const commentCount = await prisma.comment.count({
    where: { workId: { in: workIds }, isHidden: false },
  })

  const commentsPerChapter = chapterCount > 0
    ? commentCount / chapterCount
    : 0

  // Count author replies: comments where parent.comment.userId === author's userId
  // (We need to find comments by the author that are replies to readers)
  const authorReplyCount = await prisma.comment.count({
    where: {
      workId: { in: workIds },
      userId: authorId,
      parentId: { not: null }, // It's a reply
      isHidden: false,
    },
  })

  const replyRatio = commentCount > 0
    ? authorReplyCount / commentCount
    : 0

  // Comment health: blend comments-per-chapter (engagement volume) with
  // reply ratio (author participation). Normalize comments-per-chapter
  // so 5+ comments per chapter = 1.0.
  const volumeScore = Math.min(commentsPerChapter / 5, 1.0)
  const commentHealth = volumeScore * 0.4 + replyRatio * 0.6

  // ── 4. Reader Retention (Stickiness) ────────────────────────────────
  // Average consecutive chapters read per reader
  // For each reader, count max consecutive chapter numbers per work
  const readingHistory = await prisma.readingHistory.findMany({
    where: { userId: { in: readerIds }, workId: { in: workIds } },
    select: { userId: true, workId: true, section: { select: { chapterNumber: true } } },
  })

  // Group by (userId, workId) → sorted chapter numbers
  const userWorkChapters = new Map<string, number[]>()
  for (const h of readingHistory) {
    const chapterNumber = h.section?.chapterNumber
    if (chapterNumber == null) continue
    const key = `${h.userId}:${h.workId}`
    if (!userWorkChapters.has(key)) userWorkChapters.set(key, [])
    userWorkChapters.get(key)!.push(chapterNumber)
  }

  let totalConsecutive = 0
  let streakCount = 0

  for (const [, chapters] of userWorkChapters) {
    if (chapters.length < 2) continue
    chapters.sort((a, b) => a - b)

    let maxStreak = 1
    let currentStreak = 1
    for (let i = 1; i < chapters.length; i++) {
      if (chapters[i] === chapters[i - 1] + 1) {
        currentStreak++
        maxStreak = Math.max(maxStreak, currentStreak)
      } else {
        currentStreak = 1
      }
    }
    totalConsecutive += maxStreak
    streakCount++
  }

  // Normalize: 10+ consecutive chapters = 1.0
  const avgConsecutive = streakCount > 0
    ? totalConsecutive / streakCount
    : 0
  const readerRetention = Math.min(avgConsecutive / 10, 1.0)

  // ── 5. Publishing Consistency ───────────────────────────────────────
  // Standard deviation of days between chapter publishes (lower = more consistent)
  const publishedSections = await prisma.section.findMany({
    where: { workId: { in: workIds }, publishedAt: { not: null } },
    select: { publishedAt: true },
    orderBy: { publishedAt: 'asc' },
  })

  let publishingConsistency = 0.5 // Neutral default for single chapter
  if (publishedSections.length >= 3) {
    const gaps: number[] = []
    for (let i = 1; i < publishedSections.length; i++) {
      const gap = (publishedSections[i].publishedAt!.getTime() -
                   publishedSections[i - 1].publishedAt!.getTime()) /
                  (1000 * 60 * 60 * 24) // days
      gaps.push(gap)
    }

    const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length
    const variance = gaps.reduce((sum, g) => sum + (g - mean) ** 2, 0) / gaps.length
    const stdDev = Math.sqrt(variance)

    // Score: tight std dev (1-3 days) = 1.0, very erratic (30+ day std dev) = 0.0
    // A weekly schedule has std dev near 0 — daily has ~1-2 days variance
    publishingConsistency = Math.max(0, 1 - (stdDev / 30))
  }

  // ── Aggregate Score ──────────────────────────────────────────────────
  const rawScore =
    completionRate * COMPLETION_WEIGHT * 100 +
    returnRate * RETURN_WEIGHT * 100 +
    commentHealth * COMMENT_WEIGHT * 100 +
    readerRetention * RETENTION_WEIGHT * 100 +
    publishingConsistency * CONSISTENCY_WEIGHT * 100

  const score = Math.round(Math.min(rawScore, 100))

  return {
    authorId,
    score,
    signals: {
      completionRate: Math.round(completionRate * 100) / 100,
      returnRate: Math.round(returnRate * 100) / 100,
      commentHealth: Math.round(commentHealth * 100) / 100,
      readerRetention: Math.round(readerRetention * 100) / 100,
      publishingConsistency: Math.round(publishingConsistency * 100) / 100,
    },
    totalReaders: readerIds.length,
    totalWorks: works.length,
    computedAt: new Date(),
  }
}

// ─── Batch + Persistence ────────────────────────────────────────────────────

/**
 * Compute credibility for all authors with published works.
 * Stores results in SiteSettings as JSON for fast retrieval without joins.
 * Safe to run as a cron job — each author computed independently.
 */
export async function computeAllAuthorCredibility(): Promise<{
  computed: number
  skipped: number
  results: AuthorCredibilityScore[]
}> {
  // Find all unique authors with published works
  const authors = await prisma.work.groupBy({
    by: ['authorId'],
    where: { status: { in: ['published', 'ongoing', 'completed', 'hiatus'] } },
  })

  const results: AuthorCredibilityScore[] = []
  let skipped = 0

  for (const { authorId } of authors) {
    const score = await computeAuthorCredibility(authorId)
    if (score) {
      results.push(score)
    } else {
      skipped++
    }
  }

  // Store in SiteSettings as a bulk JSON blob for fast lookups
  const scoresJson = JSON.stringify(
    results.map(r => ({
      authorId: r.authorId,
      score: r.score,
      signals: r.signals,
      totalReaders: r.totalReaders,
      totalWorks: r.totalWorks,
      computedAt: r.computedAt.toISOString(),
    }))
  )

  try {
    await prisma.siteSettings.upsert({
      where: { key: 'author_credibility_scores' },
      create: {
        key: 'author_credibility_scores',
        value: scoresJson,
        type: 'text',
        label: 'Author Credibility Scores',
        group: 'features',
      },
      update: { value: scoresJson },
    })
  } catch {
    // SiteSettings table might not exist in local dev — safe to ignore
  }

  return { computed: results.length, skipped, results }
}

// ─── Fast Lookup ────────────────────────────────────────────────────────────

/**
 * Get a cached credibility score for an author.
 * Returns 50 (neutral) if no score has been computed yet.
 *
 * Uses a local cache with 5-minute TTL to avoid hitting SiteSettings
 * on every recommendation query.
 */
let scoreCache: Map<string, number> | null = null
let scoreCacheTimestamp = 0
const SCORE_CACHE_TTL_MS = 300_000 // 5 minutes

export async function getAuthorCredibility(authorId: string): Promise<number> {
  const now = Date.now()

  // Refresh cache if stale
  if (!scoreCache || (now - scoreCacheTimestamp) > SCORE_CACHE_TTL_MS) {
    scoreCache = new Map()
    try {
      const setting = await (await import('@/lib/database/PrismaService')).prisma
        .siteSettings.findUnique({
          where: { key: 'author_credibility_scores' },
          select: { value: true },
        })
      if (setting?.value) {
        const scores = JSON.parse(setting.value) as Array<{
          authorId: string; score: number
        }>
        for (const s of scores) {
          scoreCache.set(s.authorId, s.score)
        }
      }
    } catch {
      // No cached scores yet — return neutral
    }
    scoreCacheTimestamp = now
  }

  return scoreCache.get(authorId) ?? 50 // Neutral default: neither boost nor penalty
}

/**
 * Convert a credibility score (0-100) to a ranking multiplier.
 *
 *   Score 0-20  → multiplier 0.5  (low credibility — penalty)
 *   Score 50    → multiplier 1.0  (neutral — no effect)
 *   Score 80+   → multiplier 1.3  (high credibility — boost)
 *   Score 100   → multiplier 1.5  (exceptional — max boost)
 *
 * The curve is intentionally asymmetric: penalties are harsher than boosts.
 * A bad author loses half their score; a great author gains at most +50%.
 */
export function credibilityMultiplier(score: number): number {
  if (score < 0 || score > 100) return 1.0

  if (score < 20) return 0.5   // Poor: significant penalty
  if (score < 35) return 0.7   // Below average
  if (score < 45) return 0.85  // Slightly below
  if (score <= 55) return 1.0  // Neutral zone
  if (score < 70) return 1.1   // Above average
  if (score < 85) return 1.2   // Good
  return 1.3 + (score - 85) / 15 * 0.2 // 1.3 → 1.5 for elite authors
}

/**
 * Invalidate the local credibility cache — call after recomputing scores.
 */
export function invalidateCredibilityCache(): void {
  scoreCache = null
  scoreCacheTimestamp = 0
}