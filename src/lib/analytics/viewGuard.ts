/**
 * View integrity guard — cheap, dependency-light anti view-botting for
 * POST /api/works/[id]/view.
 *
 * Signals checked (in order):
 *  1. User-Agent looks like a bot/script/headless browser (or is empty).
 *  2. Dwell time: the reader must report having actually stayed on the chapter
 *     for a couple of seconds before the view counts (bots hitting the API
 *     directly have no proof-of-read).
 *  3. Per-IP burst limit — max views per IP per minute across all works.
 *  4. Unique view window — one counted view per viewer (signed-in user id, or
 *     hashed IP for guests) per work per 30 minutes.
 *  5. Per-IP daily cap across all works — past this, views are ignored.
 *
 * Uses the Upstash Redis shim when configured (shared across processes and
 * restarts), with an in-memory fallback for local dev. Raw IPs are never
 * stored — only a peppered hash. Every rejection bumps a daily counter and
 * logs a line so botting attempts are *visible* rather than silent.
 */

import crypto from 'crypto'
import type { NextRequest } from 'next/server'
import { getRedis } from '@/lib/redis'

export type ViewRejection = 'bot' | 'no-proof' | 'burst' | 'dedupe' | 'ip-cap'

export const VIEW_MIN_DWELL_MS = 2000
export const VIEW_UNIQUE_WINDOW_S = 30 * 60
export const VIEW_BURST_LIMIT = 15
export const VIEW_BURST_WINDOW_S = 60
export const VIEW_IP_DAILY_LIMIT = 300

const BOT_UA =
  /bot\b|crawler|spider|crawl|slurp|bingpreview|facebookexternalhit|embedly|quora link preview|pinterest|vkshare|w3c_validator|curl\/|wget\/|python-|python\/|go-http-client|java\/|okhttp|axios\/|node-fetch|undici|headless|phantomjs|puppeteer|playwright|selenium|scrapy|httpclient|libwww|http_request|postman|insomnia/i

function pepper(): string {
  return process.env.NEXTAUTH_SECRET || process.env.AUTH_SECRET || 'chapturs-view-guard'
}

function utcDate(): string {
  return new Date().toISOString().slice(0, 10)
}

/** Real client IP as seen by nginx/Cloudflare (never trust a raw client-supplied header on its own). */
export function getClientIp(req: NextRequest): string {
  const real = req.headers.get('x-real-ip')?.trim()
  if (real) return real
  const cf = req.headers.get('cf-connecting-ip')?.trim()
  if (cf) return cf
  const xff = req.headers.get('x-forwarded-for')
  if (xff) return xff.split(',')[0].trim()
  return 'unknown'
}

export function hashIp(ip: string): string {
  return crypto.createHash('sha256').update(`${pepper()}:${ip}`).digest('hex').slice(0, 32)
}

export function isBotUserAgent(ua: string | null | undefined): boolean {
  if (!ua || !ua.trim()) return true
  return BOT_UA.test(ua)
}

// ---- fixed-window counters: Redis first, in-memory fallback ----
const memoryWindows = new Map<string, { count: number; resetAt: number }>()

async function bump(key: string, windowSec: number): Promise<number> {
  const redis = getRedis()
  if (redis) {
    try {
      const count = await redis.incr(key)
      if (count === 1) await redis.expire(key, windowSec)
      return count
    } catch {
      // Redis unreachable — fall through to the local counter rather than failing open silently
    }
  }
  const now = Date.now()
  const entry = memoryWindows.get(key)
  if (!entry || now > entry.resetAt) {
    memoryWindows.set(key, { count: 1, resetAt: now + windowSec * 1000 })
    // opportunistic cleanup so the map can't grow forever
    if (memoryWindows.size > 5000) {
      for (const [k, v] of memoryWindows) if (now > v.resetAt) memoryWindows.delete(k)
    }
    return 1
  }
  entry.count += 1
  return entry.count
}

/** Fixed-window counter (exported so other integrity checks, e.g. ad impressions, share the same Redis/fallback logic). */
export async function bumpWindow(key: string, windowSec: number): Promise<number> {
  return bump(key, windowSec)
}

async function peek(key: string): Promise<number> {
  const redis = getRedis()
  if (redis) {
    try {
      const v = await redis.get<string | number>(key)
      const n = typeof v === 'number' ? v : parseInt(String(v ?? '0'), 10)
      return Number.isFinite(n) ? n : 0
    } catch {
      /* fall through */
    }
  }
  const entry = memoryWindows.get(key)
  if (!entry || Date.now() > entry.resetAt) return 0
  return entry.count
}

async function recordDecision(outcome: 'counted' | ViewRejection): Promise<void> {
  // Telemetry for detection — how many views were counted vs blocked today.
  await bump(`vg:day:${utcDate()}:${outcome}`, 2 * 24 * 3600).catch(() => {})
}

export interface ViewGuardInput {
  req: NextRequest
  workId: string
  userId?: string | null
  readMs?: number | null
}

export interface ViewGuardResult {
  counted: boolean
  reason?: ViewRejection
  ipHash: string
}

export async function evaluateView(input: ViewGuardInput): Promise<ViewGuardResult> {
  const { req, workId, userId, readMs } = input
  const ip = getClientIp(req)
  const ipHash = hashIp(ip)

  const reject = async (reason: ViewRejection): Promise<ViewGuardResult> => {
    await recordDecision(reason)
    // Log a line so sustained attempts show up in the app logs without needing any extra tooling.
    console.warn(
      `[view-guard] blocked ${reason} work=${workId} viewer=${userId ? 'u:' + userId.slice(0, 8) : 'ip:' + ipHash.slice(0, 8)}`
    )
    return { counted: false, reason, ipHash }
  }

  // 1. Bot / script user agent
  if (isBotUserAgent(req.headers.get('user-agent'))) {
    return reject('bot')
  }

  // 2. Proof of read — the reader has to report real dwell time on the chapter
  if (typeof readMs !== 'number' || !Number.isFinite(readMs) || readMs < VIEW_MIN_DWELL_MS) {
    return reject('no-proof')
  }

  // 3. Per-IP burst across all works
  const burst = await bump(`vg:burst:${ipHash}`, VIEW_BURST_WINDOW_S)
  if (burst > VIEW_BURST_LIMIT) {
    return reject('burst')
  }

  // 4. Unique viewer window per work (signed-in user, else hashed IP)
  const viewerKey = userId ? `u:${userId}` : `i:${ipHash}`
  const uniq = await bump(`vg:uniq:${workId}:${viewerKey}`, VIEW_UNIQUE_WINDOW_S)
  if (uniq > 1) {
    return reject('dedupe')
  }

  // 5. Per-IP daily cap across all works
  const daily = await bump(`vg:ipday:${ipHash}:${utcDate()}`, 25 * 3600)
  if (daily > VIEW_IP_DAILY_LIMIT) {
    return reject('ip-cap')
  }

  await recordDecision('counted')
  return { counted: true, ipHash }
}

/** Today's counted vs blocked breakdown for the admin dashboard / debugging. */
export async function getViewGuardSummary(): Promise<{
  date: string
  counted: number
  blocked: Record<string, number>
  totalBlocked: number
}> {
  const date = utcDate()
  const reasons: ViewRejection[] = ['bot', 'no-proof', 'burst', 'dedupe', 'ip-cap']
  const [counted, ...counts] = await Promise.all([
    peek(`vg:day:${date}:counted`),
    ...reasons.map((r) => peek(`vg:day:${date}:${r}`)),
  ])
  const blocked: Record<string, number> = {}
  let totalBlocked = 0
  reasons.forEach((r, i) => {
    blocked[r] = counts[i] || 0
    totalBlocked += counts[i] || 0
  })
  return { date, counted: counted || 0, blocked, totalBlocked }
}
