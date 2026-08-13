/**
 * Engagement Weight Configuration System
 *
 * Inspired by X's open-sourced scoring hierarchy where a single author-reply-back
 * is worth 150× a passive like. The core insight: signals that indicate genuine
 * reader investment (conversation, completion, return) massively outweigh passive
 * engagement (likes, views).
 *
 * Weights are configurable per environment and can be tuned from real data.
 * The baseline values mirror X's ratios adapted for webnovel consumption patterns:
 *
 *   - Conversation dominates (comments + replies = community health)
 *   - Completion signals are strong (finishing a work > starting it)
 *   - Passive engagement is weak (likes are noise)
 *   - Negative signals are catastrophic (blocks/reports = hard filter)
 *
 * Design principle: these are MULTIPLIERS, not additive scores.
 * A work scoring 0.3 in "likes" becomes 0.3 * weight in the final score.
 */

// ─── Signal Categories ──────────────────────────────────────────────────────

export enum SignalWeightCategory {
  CONVERSATION = 'conversation',   // Comments, replies, discussion depth
  COMPLETION = 'completion',       // Reading to the end, return visits
  INVESTMENT = 'investment',       // Bookmarks, subscriptions
  ENGAGEMENT = 'engagement',       // Likes, shares
  PASSIVE = 'passive',             // Views, impressions
  NEGATIVE = 'negative',           // Skips, blocks, reports
}

// ─── Individual Signal Weights ──────────────────────────────────────────────

export interface EngagementWeightConfig {
  // ── Conversation (strongest positive signals) ──
  authorReplyToComment: number    // Author replies to reader comment — the crown jewel
  readerComment: number           // Reader leaves a comment
  commentThreadDepth: number      // Deep threaded discussion (3+ replies)
  commentLike: number             // User likes another user's comment

  // ── Completion (strong reading investment) ──
  workCompleted: number           // Reader finished the entire work
  chapterCompleted: number        // Reader finished a chapter
  returnVisit: number             // Reader returned after 24+ hours away
  highScrollDepth: number         // Scrolled past 80% of chapter

  // ── Investment (medium-weight) ──
  bookmark: number                // Bookmarked for later/notification
  subscribe: number               // Subscribed to author
  share: number                   // Shared work externally

  // ── Engagement (low-weight, high-volume) ──
  like: number                    // Liked a work or chapter
  chapterReaction: number         // Reacted to a chapter

  // ── Passive (minimal weight) ──
  view: number                    // Opened a work/chapter
  viewDuration: number            // Time spent (normalized)
  impression: number              // Saw in feed

  // ── Negative (subtractive multipliers) ──
  skip: number                    // Skipped a recommendation
  didNotFinish: number            // Abandoned mid-work
  blockAuthor: number             // Blocked the author (hard filter)
  reportContent: number           // Reported content (catastrophic)
}

// ─── Baseline Weights (X-inspired, adapted for webnovels) ──────────────────
//
// Design rationale:
//   Like = 0.5 is our baseline (1×) — same as X's published weight
//   Author reply = 75 is 150× like — conversation is everything
//   Bookmark = 10 is 20× like — intentional saving signals strong intent
//   View = 0.005 is 0.01× like — impressions are noise
//   Block = hard filter — never show again
//   Report = catastrophic — triggers moderation review, zeroes all scores

export const DEFAULT_ENGAGEMENT_WEIGHTS: EngagementWeightConfig = {
  // Conversation
  authorReplyToComment: 75.0,     // 150× like
  readerComment: 13.5,            // 27× like
  commentThreadDepth: 20.0,       // Bonus per depth level beyond 2
  commentLike: 3.0,               // 6× like — engaging with community

  // Completion
  workCompleted: 25.0,            // 50× like — finishing is the strongest read signal
  chapterCompleted: 5.0,          // 10× like
  returnVisit: 8.0,               // 16× like — came back for more
  highScrollDepth: 2.0,           // 4× like

  // Investment
  bookmark: 10.0,                 // 20× like
  subscribe: 12.0,                // 24× like
  share: 6.0,                     // 12× like

  // Engagement
  like: 0.5,                      // baseline (1×)
  chapterReaction: 1.0,           // 2× like

  // Passive
  view: 0.005,                    // negligible
  viewDuration: 0.01,
  impression: 0.001,

  // Negative
  skip: -5.0,                     // −10× like — actively not interested
  didNotFinish: -15.0,            // −30× like — strong disinterest
  blockAuthor: -100.0,            // Hard filter trigger
  reportContent: -500.0,          // Catastrophic — moderation review
}

// ─── Weight Resolution ──────────────────────────────────────────────────────
//
// Weights are resolved in priority order:
//   1. Environment variable ENGAGEMENT_WEIGHTS_OVERRIDE (JSON string)
//   2. Database SiteSettings key 'engagement_weights' (JSON string)
//   3. DEFAULT_ENGAGEMENT_WEIGHTS (compiled baseline)
//
// This allows live-tuning without redeploy. Store partial overrides —
// unspecified keys fall through to the baseline.

let cachedWeights: EngagementWeightConfig | null = null
let cacheTimestamp = 0
const CACHE_TTL_MS = 60_000 // 1 minute

/**
 * Resolve the active engagement weight configuration.
 * Cached for 60 seconds to avoid repeated DB/ENV lookups.
 */
export async function getEngagementWeights(): Promise<EngagementWeightConfig> {
  const now = Date.now()
  if (cachedWeights && (now - cacheTimestamp) < CACHE_TTL_MS) {
    return cachedWeights
  }

  // Start with defaults
  const weights = { ...DEFAULT_ENGAGEMENT_WEIGHTS }

  // Layer 2: Database override
  try {
    // Dynamic import to avoid circular deps — PrismaService is heavy
    const { prisma } = await import('@/lib/database/PrismaService')
    const setting = await prisma.siteSettings.findUnique({
      where: { key: 'engagement_weights' },
      select: { value: true },
    })
    if (setting?.value) {
      const dbWeights = JSON.parse(setting.value) as Partial<EngagementWeightConfig>
      Object.assign(weights, dbWeights)
    }
  } catch {
    // DB might not have SiteSettings or table might not exist yet — safe to ignore
  }

  // Layer 1: Environment variable (highest priority)
  const envOverride = process.env.ENGAGEMENT_WEIGHTS_OVERRIDE
  if (envOverride) {
    try {
      const envWeights = JSON.parse(envOverride) as Partial<EngagementWeightConfig>
      Object.assign(weights, envWeights)
    } catch {
      console.error('[EngagementWeights] Invalid ENGAGEMENT_WEIGHTS_OVERRIDE JSON — ignoring')
    }
  }

  cachedWeights = weights
  cacheTimestamp = now
  return weights
}

/**
 * Invalidate the weight cache — call after updating SiteSettings.
 */
export function invalidateWeightCache(): void {
  cachedWeights = null
  cacheTimestamp = 0
}

// ─── Signal → Weight Mapping ────────────────────────────────────────────────

/**
 * Map a SignalType string to its weight in the config.
 * Returns 0 for unmapped signals.
 */
export function getSignalWeight(
  signalType: string,
  weights: EngagementWeightConfig,
): number {
  const mapping: Record<string, keyof EngagementWeightConfig> = {
    // SignalTracker signal types → weight config keys
    like: 'like',
    bookmark: 'bookmark',
    subscribe: 'subscribe',
    share: 'share',
    view_start: 'view',
    view_duration: 'viewDuration',
    scroll_depth: 'highScrollDepth', // Only high scroll depth counts
    completion_rate: 'workCompleted',
    return_visit: 'returnVisit',
    skip: 'skip',
    dislike: 'didNotFinish', // Closest analog
    block_author: 'blockAuthor',
    report_content: 'reportContent',
    // Conversation signals (new)
    reader_comment: 'readerComment',
    author_reply: 'authorReplyToComment',
    comment_thread: 'commentThreadDepth',
    comment_like: 'commentLike',
    chapter_reaction: 'chapterReaction',
    impression: 'impression',
    dnf: 'didNotFinish',
  }

  const key = mapping[signalType]
  if (!key) return 0
  return weights[key]
}

// ─── Score Normalization ────────────────────────────────────────────────────

/**
 * Normalize a raw weighted score into [0, 1] range using sigmoid compression.
 * Prevents a single virally-engaged work from drowning out everything else.
 *
 * Uses a tunable midpoint: scores at `midpoint` map to 0.5.
 * Default midpoint of 10.0 means a work with 10× baseline engagement
 * (e.g., 20 likes worth of signals) maps to ~0.5 normalized.
 */
export function normalizeScore(
  rawScore: number,
  midpoint: number = 10.0,
): number {
  // Sigmoid: 1 / (1 + e^(-k * (x - midpoint)))
  // k controls steepness; 0.15 gives a gentle curve
  const k = 0.15
  const normalized = 1 / (1 + Math.exp(-k * (rawScore - midpoint)))

  // Clamp negative scores to 0 (negative signals handled separately)
  if (rawScore < 0) return 0

  return Math.min(normalized, 1.0)
}

// ─── Category Aggregation ───────────────────────────────────────────────────

/**
 * Aggregate a set of weighted signals into a category score.
 * Useful for computing "conversation health" or "completion quality" sub-scores.
 */
export function aggregateCategoryScore(
  signals: Array<{ type: string; value: number }>,
  weights: EngagementWeightConfig,
): { raw: number; normalized: number } {
  let raw = 0
  for (const signal of signals) {
    const weight = getSignalWeight(signal.type, weights)
    raw += signal.value * weight
  }
  return { raw, normalized: normalizeScore(raw) }
}