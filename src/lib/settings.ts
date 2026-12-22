import { prisma } from '@/lib/database/PrismaService'

/**
 * Read a single SiteSettings value by key.
 * Returns null if the key doesn't exist.
 */
export async function getSetting(key: string): Promise<string | null> {
  const setting = await prisma.siteSettings.findUnique({ where: { key } })
  return setting?.value ?? null
}

/**
 * Returns true when the premium_enabled SiteSettings key is 'true'.
 * Defaults to false — Stripe stays off until an admin explicitly flips the flag.
 */
export async function getPremiumEnabled(): Promise<boolean> {
  const value = await getSetting('premium_enabled')
  return value === 'true'
}

/**
 * Returns true when creator payouts are enabled in SiteSettings.
 */
export async function getCreatorPayoutsEnabled(): Promise<boolean> {
  const value = await getSetting('creator_payouts')
  return value === 'true'
}


/** Ad revenue model: US dollars per 1,000 impressions (used to value each impression at settlement). */
export async function getAdsEcpmUsd(): Promise<number> {
  const raw = await getSetting('ads_ecpm_usd')
  const n = raw ? parseFloat(raw) : NaN
  return Number.isFinite(n) && n >= 0 ? n : 2.0
}

/** Platform-ad revenue share that goes to the creator pool, as a percent (0-100). Default 70. */
export async function getAdCreatorSharePct(): Promise<number> {
  const raw = await getSetting('ad_creator_share_pct')
  const n = raw ? parseFloat(raw) : NaN
  if (!Number.isFinite(n)) return 70
  return Math.max(0, Math.min(100, n))
}

/** Share of the creator pool that goes to the credited fan-translator on translated reads, percent. Default 20. */
export async function getTranslatorSharePct(): Promise<number> {
  const raw = await getSetting('translator_revenue_share_pct')
  const n = raw ? parseFloat(raw) : NaN
  if (!Number.isFinite(n)) return 20
  return Math.max(0, Math.min(100, n))
}
