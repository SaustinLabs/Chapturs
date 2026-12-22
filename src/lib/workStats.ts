/**
 * Canonical work statistics helper.
 *
 * `Work.viewCount` is the live counter incremented by POST /api/works/[id]/view.
 * The legacy `statistics` JSON column only holds seed/derived values and goes
 * stale (e.g. views: 0 on real works). Every API that returns a work must merge
 * them so `views` reflects the real counter — and live relation counts
 * (likes/bookmarks/sections) must not be overwritten by the stale JSON.
 */
export function parseStatistics(raw: unknown): Record<string, any> {
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw || '{}')
      return parsed && typeof parsed === 'object' ? parsed : {}
    } catch {
      return {}
    }
  }
  return raw && typeof raw === 'object' ? { ...(raw as Record<string, any>) } : {}
}

export function workStatistics(
  raw: unknown,
  viewCount: unknown,
  extra: Record<string, any> = {}
): Record<string, any> {
  const parsed = parseStatistics(raw)
  const liveViews = Number(viewCount)
  const views = Number.isFinite(liveViews) && liveViews > 0 ? liveViews : Number(parsed.views) || 0
  return { ...parsed, ...extra, views }
}
