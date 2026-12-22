/**
 * Guest reading bookmarks (localStorage) — mirrors the server-side
 * ReadingHistory bookmark so signed-out readers also resume where they stopped,
 * and a guest bookmark carries over when they sign in on the same device.
 */
export interface LocalBookmark {
  sectionId: string
  progress: number // 0..100
  scrollFraction: number // 0..1 within the section body
  ts: number
}

const key = (workId: string) => `reader-bookmark-${workId}`

export function readLocalBookmark(workId: string | null | undefined): LocalBookmark | null {
  if (!workId || typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(key(workId))
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed.sectionId !== 'string') return null
    const progress = Number(parsed.progress)
    const scrollFraction = Number(parsed.scrollFraction)
    if (!Number.isFinite(progress) || !Number.isFinite(scrollFraction)) return null
    return { sectionId: parsed.sectionId, progress, scrollFraction, ts: Number(parsed.ts) || 0 }
  } catch {
    return null
  }
}

export function writeLocalBookmark(
  workId: string | null | undefined,
  bookmark: { sectionId: string; progress: number; scrollFraction: number }
): void {
  if (!workId || typeof window === 'undefined') return
  try {
    const value: LocalBookmark = {
      sectionId: bookmark.sectionId,
      progress: Math.max(0, Math.min(100, Math.round(bookmark.progress))),
      scrollFraction: Math.max(0, Math.min(1, Math.round(bookmark.scrollFraction * 1000) / 1000)),
      ts: Date.now(),
    }
    window.localStorage.setItem(key(workId), JSON.stringify(value))
  } catch {
    /* ignore quota / privacy mode */
  }
}

/** True when a bookmark is for this section and worth resuming to. */
export function canResumeBookmark(
  bookmark: { sectionId?: string | null; progress?: number | null; scrollFraction?: number | null } | null | undefined,
  sectionId: string
): bookmark is { sectionId: string; progress?: number | null; scrollFraction: number } {
  if (!bookmark || bookmark.sectionId !== sectionId) return false
  const frac = typeof bookmark.scrollFraction === 'number' ? bookmark.scrollFraction : null
  if (frac === null || !Number.isFinite(frac) || frac < 0.02) return false
  if (typeof bookmark.progress === 'number' && bookmark.progress >= 96) return false
  return true
}
