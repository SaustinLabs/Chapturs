/**
 * Ad revenue settlement + distribution engine.
 *
 * Raw AdImpression rows are recorded as readers view chapters (revenue = 0,
 * settledAt = null). This job turns each pending impression into money:
 *
 *   gross        = ads_ecpm_usd / 1000                (per-impression USD value)
 *   creatorPool  = gross * creator share (70% default)
 *   platform     = gross - creatorPool                 (kept by Chapturs)
 *
 * The creator pool is distributed to rights holders:
 *   - translator (if the chapter was read in a language with a credited fan
 *     translation): translator_revenue_share_pct of the creator pool (default 20%)
 *   - collaborators: active WorkCollaborator rows with revenueShare > 0 take
 *     that percent of the remaining pool (sum clamped to 100%)
 *   - owner (the work's author): everything left
 *
 * Every payee gets a RevenueSplit ledger row and their AuthorEarnings wallet
 * (pendingPayout / totalRevenue) is credited. One view of the same impression
 * is impossible to double-credit: the impression is claimed inside the same
 * transaction (settledAt null -> set) and splits are unique per
 * (impressionId, payeeUserId, role).
 *
 * Impressions that should not earn are settled at $0 with no splits:
 *   - adType !== 'platform' (self-promo / video inventory not sold yet)
 *   - self-views (reader is the owner of the work) — prevents self-dealing
 */

import { prisma } from '@/lib/database/PrismaService'
import { getAdsEcpmUsd, getAdCreatorSharePct, getTranslatorSharePct } from '@/lib/settings'

const round6 = (n: number) => Math.round(n * 1e6) / 1e6

export interface SettleResult {
  inspected: number
  settled: number
  zeroed: number
  splitRows: number
  grossRevenue: number
  creatorPool: number
  platformShare: number
}

type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0] | typeof prisma

/** Find (or lazily create) the Author wallet record for a user. */
async function ensureAuthorForUser(tx: any, userId: string): Promise<string> {
  const existing = await tx.author.findUnique({ where: { userId }, select: { id: true } })
  if (existing) return existing.id
  const created = await tx.author.create({ data: { userId }, select: { id: true } })
  return created.id
}

async function creditEarnings(
  tx: any,
  authorId: string,
  amount: number,
  opts: { countImpression: boolean; clicked: boolean }
) {
  const data = {
    totalRevenue: { increment: amount },
    pendingPayout: { increment: amount },
    lastCalculatedAt: new Date(),
    ...(opts.countImpression ? { totalImpressions: { increment: 1 } } : {}),
    ...(opts.countImpression && opts.clicked ? { totalClicks: { increment: 1 } } : {}),
  }
  await tx.authorEarnings.upsert({
    where: { authorId },
    update: data,
    create: {
      authorId,
      totalRevenue: amount,
      pendingPayout: amount,
      totalImpressions: opts.countImpression ? 1 : 0,
      totalClicks: opts.countImpression && opts.clicked ? 1 : 0,
      lastCalculatedAt: new Date(),
    },
  })
}

export async function settleAdRevenue(options: { limit?: number; minAgeMs?: number } = {}): Promise<SettleResult> {
  const limit = options.limit ?? 500
  const minAgeMs = options.minAgeMs ?? 30_000 // let impressions age a bit so late clicks/views coalesce

  const result: SettleResult = {
    inspected: 0,
    settled: 0,
    zeroed: 0,
    splitRows: 0,
    grossRevenue: 0,
    creatorPool: 0,
    platformShare: 0,
  }

  const [ecpm, defaultCreatorSharePct, translatorSharePct] = await Promise.all([
    getAdsEcpmUsd(),
    getAdCreatorSharePct(),
    getTranslatorSharePct(),
  ])
  const perImpression = ecpm / 1000

  const cutoff = new Date(Date.now() - minAgeMs)
  const pending = await prisma.adImpression.findMany({
    where: { settledAt: null, createdAt: { lt: cutoff } },
    orderBy: { createdAt: 'asc' },
    take: limit,
    select: {
      id: true,
      userId: true,
      authorId: true,
      workId: true,
      sectionId: true,
      adType: true,
      clicked: true,
      language: true,
      work: {
        select: {
          id: true,
          authorId: true,
          author: { select: { id: true, userId: true } },
          defaultAdConfig: { select: { creatorRevenueShare: true } },
          collaborators: {
            where: { status: 'active', revenueShare: { gt: 0 } },
            select: { userId: true, revenueShare: true },
          },
        },
      },
    },
  })

  for (const imp of pending) {
    result.inspected++
    try {
      await prisma.$transaction(async (tx) => {
        // Claim the impression atomically — if another worker got it first, stop.
        const claimed = await tx.adImpression.updateMany({
          where: { id: imp.id, settledAt: null },
          data: { settledAt: new Date() },
        })
        if (claimed.count === 0) return

        const work = imp.work
        const ownerUserId = work?.author?.userId
        const ownerAuthorId = work?.authorId ?? imp.authorId

        const isPlatformAd = imp.adType === 'platform'
        const isSelfView = !!imp.userId && !!ownerUserId && imp.userId === ownerUserId
        const gross = isPlatformAd && !isSelfView ? perImpression : 0

        if (gross <= 0 || !work) {
          result.zeroed++
          await tx.adImpression.update({ where: { id: imp.id }, data: { revenue: 0 } })
          return
        }

        // Creator share for this work (work-level config wins over the global default)
        const configShare = work.defaultAdConfig?.creatorRevenueShare
        const creatorSharePct =
          typeof configShare === 'number' && configShare > 0 && configShare <= 1
            ? configShare * 100
            : configShare && configShare > 1 && configShare <= 100
              ? configShare
              : defaultCreatorSharePct
        const creatorShare = Math.max(0, Math.min(1, creatorSharePct / 100))
        const creatorPool = round6(gross * creatorShare)
        const platformShare = round6(gross - creatorPool)

        const splits: Array<{ userId: string; role: string; amount: number }> = []
        let remaining = creatorPool

        // 1) Translator — only when reading a translation with a credited translator
        if (imp.language && imp.language !== 'en') {
          const translation = await tx.fanTranslation.findFirst({
            where: {
              chapterId: imp.sectionId,
              languageCode: imp.language,
              status: 'active',
              translatorId: { not: null },
            },
            select: { translatorId: true },
            orderBy: { qualityOverall: 'desc' },
          })
          const translatorId = translation?.translatorId || null
          if (translatorId && translatorId !== ownerUserId && translatorSharePct > 0) {
            const amount = round6(creatorPool * (translatorSharePct / 100))
            if (amount > 0) {
              splits.push({ userId: translatorId, role: 'translator', amount })
              remaining = round6(remaining - amount)
            }
          }
        }

        // 2) Collaborators — percent of the remaining creator pool, clamped to 100%
        let collabTotalPct = 0
        for (const c of work.collaborators || []) {
          if (!c.userId || c.userId === ownerUserId) continue
          if (collabTotalPct >= 100) break
          const pct = Math.max(0, Math.min(100 - collabTotalPct, Number(c.revenueShare) || 0))
          if (pct <= 0) continue
          const amount = round6(remaining * (pct / 100))
          collabTotalPct += pct
          if (amount > 0) splits.push({ userId: c.userId, role: 'collaborator', amount })
        }
        const collabAmount = round6(
          splits.filter((s) => s.role === 'collaborator').reduce((sum, s) => sum + s.amount, 0)
        )

        // 3) Owner takes the rest
        const ownerAmount = round6(remaining - collabAmount)
        if (ownerAmount > 0 && ownerUserId) {
          splits.push({ userId: ownerUserId, role: 'owner', amount: ownerAmount })
        }

        // Persist splits + credit wallets. AuthorEarnings credit happens only
        // once per unique split row (idempotent under retries).
        let splitRows = 0
        for (const s of splits) {
          const payeeAuthorId =
            s.role === 'owner' && ownerUserId && s.userId === ownerUserId
              ? ownerAuthorId
              : await ensureAuthorForUser(tx, s.userId)

          let created = false
          try {
            await tx.revenueSplit.create({
              data: {
                impressionId: imp.id,
                workId: work.id,
                sectionId: imp.sectionId,
                payeeUserId: s.userId,
                payeeAuthorId,
                role: s.role,
                sharePct: creatorPool > 0 ? round6((s.amount / creatorPool) * 100) : 0,
                amount: s.amount,
              },
            })
            created = true
          } catch {
            // unique (impressionId, payeeUserId, role) already exists — already credited
            created = false
          }
          if (created) {
            splitRows++
            await creditEarnings(tx, payeeAuthorId, s.amount, {
              countImpression: s.role === 'owner',
              clicked: imp.clicked,
            })
          }
        }

        await tx.adImpression.update({ where: { id: imp.id }, data: { revenue: gross } })

        result.settled++
        result.splitRows += splitRows
        result.grossRevenue = round6(result.grossRevenue + gross)
        result.creatorPool = round6(result.creatorPool + creatorPool)
        result.platformShare = round6(result.platformShare + platformShare)
      })
    } catch (err) {
      console.error(`[settle-ad-revenue] failed impression ${imp.id}:`, err instanceof Error ? err.message : err)
    }
  }

  return result
}
