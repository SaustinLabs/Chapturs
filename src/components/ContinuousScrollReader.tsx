'use client'

import { useEffect, useRef, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import ChapterBlockRenderer from '@/components/ChapterBlockRenderer'
import ChapterTopBar from '@/components/ChapterTopBar'
import ChapterTranslationBanner from '@/components/ChapterTranslationBanner'
import ChapterMobileGlossary from '@/components/ChapterMobileGlossary'
import ChapterReaderSettings, { ReaderSettings, DEFAULT_READER_SETTINGS } from '@/components/ChapterReaderSettings'
import CommentSection from '@/components/CommentSection'
import AdSlot from '@/components/ads/AdSlot'
import ChapterReactionBar from '@/components/ChapterReactionBar'
import { useToast } from '@/components/ui/Toast'
import { useT } from '@/components/I18nProvider'
import { useSession } from 'next-auth/react'
import { Section, Work } from '@/types'
import DataService from '@/lib/api/DataService'
import { readLocalBookmark, writeLocalBookmark, canResumeBookmark } from '@/lib/readerBookmark'

// ── Types ────────────────────────────────────────────────────────────────────

interface ReaderCharacter {
  id: string
  name: string
  aliases?: string[]
  [key: string]: any
}

interface ReaderGlossaryTerm {
  id?: string
  term: string
  definition: string
  category?: string
}

interface ContinuousScrollReaderProps {
  storyId: string
  initialChapterId: string
  work: Work
  allSections: Section[]
  initialSection: Section
  initialGlossary: ReaderGlossaryTerm[]
  initialCharacters: ReaderCharacter[]
  onTogglePaginated: () => void
}

// Section content is stored as either a blocks array or a { blocks: [...] } doc.
function normalizeBlocks(content: any): any[] {
  if (Array.isArray(content)) return content
  if (content && Array.isArray(content.blocks)) return content.blocks
  if (content && Array.isArray(content.content)) return content.content
  return []
}

// ── Component ────────────────────────────────────────────────────────────────

export default function ContinuousScrollReader({
  storyId,
  initialChapterId,
  work,
  allSections,
  initialSection,
  initialGlossary,
  initialCharacters,
  onTogglePaginated,
}: ContinuousScrollReaderProps) {
  const router = useRouter()
  const { data: session, status: sessionStatus } = useSession()
  const { toast } = useToast()
  const { t } = useT()

  // ── Reader settings ──────────────────────────────────────────────────────
  const [settings, setSettings] = useState<ReaderSettings>(DEFAULT_READER_SETTINGS)
  const [showSettingsDrawer, setShowSettingsDrawer] = useState(false)

  useEffect(() => {
    try {
      const stored = localStorage.getItem('reader-settings-v1')
      if (stored) setSettings((prev) => ({ ...prev, ...JSON.parse(stored) }))
    } catch {}
  }, [])

  useEffect(() => {
    try { localStorage.setItem('reader-settings-v1', JSON.stringify(settings)) } catch {}
  }, [settings])

  // ── Loaded sections ──────────────────────────────────────────────────────
  const initialIndex = allSections.findIndex((s) => s.id === initialChapterId)
  const [loadedSections, setLoadedSections] = useState<(Section | null)[]>(() => {
    // Pre-fill with nulls, set initial section
    const arr = allSections.map(() => null as Section | null)
    if (initialIndex >= 0) arr[initialIndex] = { ...initialSection, content: normalizeBlocks(initialSection.content) as any }
    return arr
  })

  // ── Social state ─────────────────────────────────────────────────────────
  const [isBookmarked, setIsBookmarked] = useState(false)
  const [isLiked, setIsLiked] = useState(false)
  const [isSubscribed, setIsSubscribed] = useState(false)
  const [showComments, setShowComments] = useState(false)
  const [resumeReady, setResumeReady] = useState(false)

  useEffect(() => {
    if (!work) return
    Promise.all([
      fetch(`/api/likes?workId=${storyId}`).then((r) => r.ok ? r.json() : null).catch(() => null),
      fetch(`/api/bookmarks?workId=${storyId}`).then((r) => r.ok ? r.json() : null).catch(() => null),
      work.authorId ? fetch(`/api/subscriptions?authorId=${work.authorId}`).then((r) => r.ok ? r.json() : null).catch(() => null) : null,
    ]).then(([like, bookmark, sub]) => {
      if (like?.data?.liked !== undefined) setIsLiked(like.data.liked)
      else if (like?.liked !== undefined) setIsLiked(like.liked)
      if (bookmark?.data?.bookmarked !== undefined) setIsBookmarked(bookmark.data.bookmarked)
      else if (bookmark?.bookmarked !== undefined) setIsBookmarked(bookmark.bookmarked)
      if (sub?.data?.subscribed !== undefined) setIsSubscribed(sub.data.subscribed)
      else if (sub?.subscribed !== undefined) setIsSubscribed(sub.subscribed)
    }).catch(() => {})
  }, [storyId, work])

  // ── Translation ──────────────────────────────────────────────────────────
  const [targetLanguage, setTargetLanguage] = useState('en')
  const [detectedLanguage, setDetectedLanguage] = useState('en')
  const [translationId, setTranslationId] = useState<string | null>(null)
  const [translationRating, setTranslationRating] = useState<number | null>(null)
  const [translatedSections, setTranslatedSections] = useState<Map<number, { title: string; content: any[] }>>(new Map())

  useEffect(() => {
    const SUPPORTED = ['es', 'fr', 'de', 'ja', 'zh', 'pt', 'ko', 'it', 'ru', 'ar']
    fetch('/api/user/profile')
      .then((r) => r.ok ? r.json() : null)
      .then((data) => {
        if (data?.preferredLanguage && SUPPORTED.includes(data.preferredLanguage)) {
          setTargetLanguage(data.preferredLanguage)
          setDetectedLanguage(data.preferredLanguage)
        } else {
          const browser = (navigator.language || '').split('-')[0].toLowerCase()
          if (SUPPORTED.includes(browser)) { setTargetLanguage(browser); setDetectedLanguage(browser) }
        }
      })
      .catch(() => {
        const browser = (navigator.language || '').split('-')[0].toLowerCase()
        if (SUPPORTED.includes(browser)) { setTargetLanguage(browser); setDetectedLanguage(browser) }
      })
  }, [])

  // ── Mobile glossary ──────────────────────────────────────────────────────
  const [showMobileGlossary, setShowMobileGlossary] = useState(false)
  const [selectedCharacterProfile, setSelectedCharacterProfile] = useState<ReaderCharacter | null>(null)

  // ── Infinite scroll with Intersection Observer ───────────────────────────
  const sentinelRef = useRef<HTMLDivElement | null>(null)
  const loadingRef = useRef(false)
  const [currentVisibleIndex, setCurrentVisibleIndex] = useState(Math.max(0, initialIndex))

  const loadSection = useCallback(async (index: number) => {
    if (index < 0 || index >= allSections.length) return
    if (loadedSections[index] !== null) return // Already loaded
    if (loadingRef.current) return

    loadingRef.current = true
    try {
      const sec = allSections[index]
      const res = await fetch(`/api/works/${storyId}/sections/${sec.id}`)
      if (res.ok) {
        const data = await res.json()
        const raw = data.section || data
        const full = { ...raw, content: normalizeBlocks(raw.content) }
        setLoadedSections((prev) => {
          const next = [...prev]
          next[index] = full
          return next
        })
      }
    } catch (err) {
      console.error('Failed to load section:', err)
    } finally {
      loadingRef.current = false
    }
  }, [allSections, loadedSections, storyId])

  // Preload the next section (earlier chapters are not rendered in scroll mode)
  useEffect(() => {
    loadSection(initialIndex + 1)
  }, [initialIndex, loadSection])

  // Intersection Observer for infinite scroll
  useEffect(() => {
    const sentinel = sentinelRef.current
    if (!sentinel) return

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          // Load next unloaded section
          const startIdx = Math.max(0, initialIndex)
          const nextUnloaded = loadedSections.findIndex((s, i) => s === null && i >= startIdx)
          if (nextUnloaded >= 0) loadSection(nextUnloaded)
        }
      },
      { rootMargin: '600px' } // Start loading 600px before reaching sentinel
    )

    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [loadedSections, loadSection, initialIndex])

  // Track visible chapter for URL update
  useEffect(() => {
    const chapterElements = document.querySelectorAll('[data-chapter-index]')
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .map((e) => parseInt((e.target as HTMLElement).dataset.chapterIndex || '0'))
          .sort((a, b) => a - b)
        if (visible.length > 0) {
          setCurrentVisibleIndex(visible[0])
        }
      },
      { threshold: 0.3 }
    )

    chapterElements.forEach((el) => observer.observe(el))
    return () => observer.disconnect()
  }, [loadedSections])

  // Count a view for the chapter that stays the visible one for a few seconds
  // (proof-of-read signal; the server also dedupes/caps per viewer and IP).
  const viewTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const visibleSectionId = allSections[currentVisibleIndex]?.id
  useEffect(() => {
    if (!resumeReady || !visibleSectionId) return
    if (viewedSectionsRef.current.has(visibleSectionId)) return
    if (viewTimerRef.current) clearTimeout(viewTimerRef.current)
    viewTimerRef.current = setTimeout(() => {
      if (viewedSectionsRef.current.has(visibleSectionId)) return
      if (document.visibilityState !== 'visible') return
      viewedSectionsRef.current.add(visibleSectionId)
      fetch(`/api/works/${storyId}/view`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sectionId: visibleSectionId, readMs: 3000 }),
      }).catch(() => {})
      if (work?.authorId) {
        fetch('/api/ads/impression', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: 'platform',
            authorId: work.authorId,
            workId: storyId,
            placement: 'inline',
            chapterId: visibleSectionId,
            language: targetLanguage,
          }),
        }).catch(() => {})
      }
    }, 3000)
    return () => {
      if (viewTimerRef.current) clearTimeout(viewTimerRef.current)
    }
  }, [visibleSectionId, resumeReady, storyId, work?.authorId, targetLanguage])

  // Update URL when visible chapter changes (debounced)
  useEffect(() => {
    if (!resumeReady) return
    const timer = setTimeout(() => {
      const sec = allSections[currentVisibleIndex]
      if (sec) {
        // history.replaceState (not router.replace): keep the shareable URL in
        // sync with the visible chapter WITHOUT triggering a Next navigation —
        // a router replace re-runs loadData on chapterId change, remounts the
        // reader and throws away the scroll position.
        try {
          window.history.replaceState(null, '', `/story/${storyId}/chapter/${sec.id}?mode=scroll`)
        } catch { /* ignore */ }
      }
    }, 500)
    return () => clearTimeout(timer)
  }, [currentVisibleIndex, allSections, storyId, resumeReady])

  // ── Reading-progress bookmark (continuous mode) ───────────────────────────
  // Stores the visible chapter + the fraction of the viewport within that
  // chapter's body, and (on load) scrolls back to that exact spot.
  const currentVisibleIndexRef = useRef(currentVisibleIndex)
  useEffect(() => { currentVisibleIndexRef.current = currentVisibleIndex }, [currentVisibleIndex])
  // Chapters this session has already reported a view for (server also
  // de-dupes one view per user/IP per work per 30 minutes).
  const viewedSectionsRef = useRef<Set<string>>(new Set())
  const loadedSectionsRef = useRef(loadedSections)
  useEffect(() => { loadedSectionsRef.current = loadedSections }, [loadedSections])
  const scrollSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const computeBookmark = useCallback(() => {
    // Bookmark the same chapter the URL points at (currentVisibleIndex) when its
    // block is loaded and on screen; otherwise whichever loaded block fills most
    // of the viewport (unloaded placeholders never count).
    const vh = window.innerHeight
    const elFor = (idx: number) => document.querySelector(`[data-chapter-index="${idx}"]`) as HTMLElement | null
    const intersects = (el: HTMLElement) => {
      const r = el.getBoundingClientRect()
      return r.bottom > 0 && r.top < vh
    }
    // Prefer the loaded chapter block that fills most of the viewport — that's the
    // text actually being read. Unloaded placeholder blocks never win over it.
    let best: { idx: number; el: HTMLElement } | null = null
    const blocks = Array.from(document.querySelectorAll('[data-chapter-index]')) as HTMLElement[]
    for (const el of blocks) {
      const idx = parseInt(el.dataset.chapterIndex || '-1', 10)
      if (idx < 0 || !allSections[idx] || !loadedSectionsRef.current[idx]) continue
      if (!intersects(el)) continue
      const r = el.getBoundingClientRect()
      const visible = Math.min(r.bottom, vh) - Math.max(r.top, 0)
      if (!best || visible > (() => { const br = best!.el.getBoundingClientRect(); return Math.min(br.bottom, vh) - Math.max(br.top, 0) })()) {
        best = { idx, el }
      }
    }
    if (!best) {
      // Nothing loaded on screen (fast scroll through placeholders): bookmark the
      // start of the chapter the URL points at.
      const pref = currentVisibleIndexRef.current
      const el = pref >= 0 && allSections[pref] ? elFor(pref) : null
      if (el && intersects(el) && allSections[pref]) {
        return { sectionId: allSections[pref].id, progress: 0, scrollFraction: 0 }
      }
      return null
    }
    const sec = allSections[best.idx]
    const h = best.el.offsetHeight
    const docTop = best.el.getBoundingClientRect().top + window.scrollY
    const span = Math.max(1, h - vh)
    const frac = Math.min(1, Math.max(0, (window.scrollY - docTop) / span))
    const progress = Math.min(100, Math.max(0, Math.round(((window.scrollY + vh - docTop) / (h + vh)) * 100)))
    return { sectionId: sec.id, progress, scrollFraction: Math.round(frac * 1000) / 1000 }
  }, [allSections])

  useEffect(() => {
    if (!resumeReady) return
    const save = () => {
      const b = computeBookmark()
      if (!b) return
      // Guests keep the bookmark locally; signed-in readers persist server-side too.
      writeLocalBookmark(storyId, b)
      if (!session?.user?.id) return
      fetch('/api/reading-progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workId: storyId, ...b }),
      }).catch(() => {})
    }
    const flush = () => {
      const b = computeBookmark()
      if (!b) return
      writeLocalBookmark(storyId, b)
      if (!session?.user?.id) return
      try {
        navigator.sendBeacon?.('/api/reading-progress', new Blob([JSON.stringify({ workId: storyId, ...b })], { type: 'application/json' }))
      } catch { /* ignore */ }
    }
    const onScroll = () => {
      if (scrollSaveTimerRef.current) clearTimeout(scrollSaveTimerRef.current)
      scrollSaveTimerRef.current = setTimeout(save, 1200)
    }
    const onVisibility = () => { if (document.visibilityState === 'hidden') flush() }
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('pagehide', flush)
      document.removeEventListener('visibilitychange', onVisibility)
      if (scrollSaveTimerRef.current) clearTimeout(scrollSaveTimerRef.current)
    }
  }, [session?.user?.id, storyId, computeBookmark, resumeReady])

  // Reading sessions (signed-in readers): one per chapter block as it becomes the
  // main visible block; flushed on chapter change / hide / unmount via sendBeacon.
  const sessRef = useRef<{ sectionId: string; startMs: number; maxFrac: number; words: number } | null>(null)
  const sectionsRef = useRef(allSections)
  useEffect(() => { sectionsRef.current = allSections }, [allSections])
  const computeBookmarkRef = useRef(computeBookmark)
  useEffect(() => { computeBookmarkRef.current = computeBookmark }, [computeBookmark])
  const flushSession = useCallback(() => {
    const cur = sessRef.current
    if (!cur) return
    sessRef.current = null
    const userId = session?.user?.id
    if (!userId) return
    const dur = Math.round((Date.now() - cur.startMs) / 1000)
    const depth = Math.min(1, Math.max(0, cur.maxFrac))
    // Ignore drive-by opens: need ≥5s on the chapter and some scroll movement.
    if (dur < 5 || depth < 0.02) return
    const vw = window.innerWidth
    const deviceType = vw < 640 ? 'mobile' : vw < 1024 ? 'tablet' : 'desktop'
    const totalWords = Math.max(1, cur.words)
    const payload = JSON.stringify({
      userId,
      workId: storyId,
      sectionId: cur.sectionId,
      startTime: new Date(cur.startMs).toISOString(),
      endTime: new Date().toISOString(),
      scrollDepth: Math.round(depth * 100) / 100,
      wordsRead: Math.round(totalWords * depth),
      totalWords,
      interactions: [],
      deviceType,
      duration: dur,
      ...(document.referrer ? { referrer: document.referrer.slice(0, 200) } : {}),
    })
    try {
      navigator.sendBeacon?.('/api/reading-sessions', new Blob([payload], { type: 'application/json' }))
    } catch { /* ignore */ }
  }, [session?.user?.id, storyId])

  useEffect(() => {
    if (!session?.user?.id || !resumeReady || !visibleSectionId) return
    const idx = sectionsRef.current.findIndex((sec) => sec.id === visibleSectionId)
    const sec = idx >= 0 ? sectionsRef.current[idx] : null
    if (!sec?.id) return
    if (sessRef.current && sessRef.current.sectionId !== sec.id) flushSession()
    sessRef.current = {
      sectionId: sec.id,
      startMs: Date.now(),
      maxFrac: 0,
      words: Number((sec as any).wordCount) || 1000,
    }
    const onScroll = () => {
      const b = computeBookmarkRef.current()
      if (b && sessRef.current && b.sectionId === sessRef.current.sectionId) {
        if (b.scrollFraction > sessRef.current.maxFrac) sessRef.current.maxFrac = b.scrollFraction
      }
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    const onVis = () => { if (document.visibilityState === 'hidden') flushSession() }
    window.addEventListener('pagehide', flushSession)
    document.addEventListener('visibilitychange', onVis)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('pagehide', flushSession)
      document.removeEventListener('visibilitychange', onVis)
      flushSession()
    }
  }, [session?.user?.id, resumeReady, visibleSectionId, storyId, flushSession])

  const resumeAttemptedRef = useRef(false)
  const resumeCancelRef = useRef<(() => void) | null>(null)
  useEffect(() => () => { (resumeCancelRef.current)?.() }, [])
  useEffect(() => {
    if (resumeAttemptedRef.current) return
    if (sessionStatus === 'loading') return
    if (!storyId || !initialChapterId || initialIndex < 0) return
    resumeAttemptedRef.current = true
    let cancelled = false
    let frames = 0
    let target: { frac: number } | null = null
    let readyTimer: ReturnType<typeof setTimeout> | null = null
    resumeCancelRef.current = () => {
      cancelled = true
      if (readyTimer) clearTimeout(readyTimer)
    }

    const apply = () => {
      if (!target) return false
      if (loadedSectionsRef.current[initialIndex] === null) return false
      const el = document.querySelector(`[data-chapter-index="${initialIndex}"]`) as HTMLElement | null
      if (!el) return false
      const h = el.offsetHeight
      if (h < 200) return false
      const vh = window.innerHeight
      const docTop = el.getBoundingClientRect().top + window.scrollY
      window.scrollTo({ top: Math.max(0, Math.round(docTop + target.frac * Math.max(1, h - vh))), behavior: 'auto' })
      return true
    }
    const tick = () => {
      if (cancelled || !target) return
      if (apply()) return
      if (++frames < 360) requestAnimationFrame(tick)
    }

    // Resume bookmark: server (signed in) or localStorage (guest / offline).
    const resolveBookmark = async () => {
      const local = readLocalBookmark(storyId)
      if (session?.user?.id) {
        try {
          const r = await fetch(`/api/reading-progress?workId=${storyId}`)
          const data = r.ok ? await r.json() : null
          if (canResumeBookmark(data, initialChapterId)) return data
        } catch { /* fall through */ }
      }
      if (canResumeBookmark(local, initialChapterId)) return local
      return null
    }

    resolveBookmark()
      .then((data) => {
        if (cancelled || !data || !canResumeBookmark(data, initialChapterId)) return
        target = { frac: data.scrollFraction }
        requestAnimationFrame(tick)
        toast.info(t('social.resumed'))
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) readyTimer = setTimeout(() => setResumeReady(true), target ? 900 : 0)
      })

    return () => { /* cleanup happens on unmount via resumeCancelRef */ }
  }, [session?.user?.id, sessionStatus, storyId, initialChapterId, initialIndex, toast])

  // ── Font size helpers ────────────────────────────────────────────────────
  const getFontSizeClass = () => {
    switch (settings.fontSize) {
      case 'small': return 'text-sm'
      case 'large': return 'text-lg'
      case 'xl': return 'text-xl'
      default: return 'text-base'
    }
  }

  const getThemeColors = () => {
    if (settings.theme === 'paper') return 'bg-amber-50 text-amber-950'
    if (settings.theme === 'night') return 'bg-slate-950 text-slate-100'
    return 'bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100'
  }

  const getLineHeightStyle = () => ({
    lineHeight: settings.lineHeight,
    fontFamily: settings.fontFamily,
  })

  // ── Render ───────────────────────────────────────────────────────────────
  const allLoaded = allSections.every((_, i) => i < Math.max(0, initialIndex) || loadedSections[i] !== null)

  return (
    <div className="min-h-screen">
      {/* Top bar */}
      <ChapterTopBar
        workId={storyId}
        chapterId={allSections[currentVisibleIndex]?.id || initialChapterId}
        isBookmarked={isBookmarked}
        isLiked={isLiked}
        isSubscribed={isSubscribed}
        onBookmark={async () => {
          const next = !isBookmarked; setIsBookmarked(next)
          try {
            const res = await fetch('/api/bookmarks', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ workId: storyId }) })
            const data = await res.json()
            if (data?.data?.bookmarked !== undefined) setIsBookmarked(data.data.bookmarked)
          } catch { setIsBookmarked(!next) }
        }}
        onLike={async () => {
          const next = !isLiked; setIsLiked(next)
          try {
            const res = await fetch('/api/likes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ workId: storyId }) })
            const data = await res.json()
            if (data?.data?.liked !== undefined) setIsLiked(data.data.liked)
          } catch { setIsLiked(!next) }
        }}
        onSubscribe={async () => {
          if (!work?.authorId) return
          const next = !isSubscribed; setIsSubscribed(next)
          try {
            const res = await fetch('/api/subscriptions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ authorId: work.authorId }) })
            const data = await res.json()
            if (!res.ok) setIsSubscribed(!next)
            else if (data?.data?.subscribed !== undefined) setIsSubscribed(data.data.subscribed)
          } catch { setIsSubscribed(!next) }
        }}
        audioEnabled={false}
        onAudioToggle={() => {}}
        targetLanguage={targetLanguage}
        onTargetLanguageChange={setTargetLanguage}
        onOpenSettings={() => setShowSettingsDrawer(true)}
        onOpenGlossary={() => setShowMobileGlossary(true)}
      />

      {/* Settings drawer */}
      {showSettingsDrawer && (
        <ChapterReaderSettings
          settings={settings}
          onChange={setSettings}
          onClose={() => setShowSettingsDrawer(false)}
        />
      )}

      {/* Content */}
      <div className="max-w-4xl mx-auto px-4">
        {/* Mode toggle */}
        <div className="flex items-center justify-between py-3 text-xs text-gray-500 dark:text-gray-400">
          <span className="flex items-center gap-1">
            {t('social.continuousScroll')}
          </span>
          <button
            onClick={onTogglePaginated}
            className="text-blue-500 hover:text-blue-600 underline dark:text-blue-400"
          >
            {t('social.switchPaginated')}
          </button>
        </div>

        {allSections.slice(Math.max(0, initialIndex)).map((sec, rel) => {
          const index = Math.max(0, initialIndex) + rel
          const section = loadedSections[index]
          const isVisible = index >= currentVisibleIndex - 2 && index <= currentVisibleIndex + 5

          return (
            <div key={sec.id} data-chapter-index={index}>
              {/* Chapter separator */}
              <div className="py-6 border-t border-gray-200 dark:border-gray-700">
                <div className="text-center">
                  <span className="text-xs font-medium text-gray-500 uppercase tracking-wider dark:text-gray-400">
                    {t('social.chapterNumber', { n: sec.chapterNumber || index + 1 })}
                  </span>
                  <h2 className="text-xl font-semibold text-gray-900 dark:text-white mt-1">
                    {section?.title || sec.title || t('social.chapterNumber', { n: sec.chapterNumber || index + 1 })}
                  </h2>
                </div>
              </div>

              {/* Chapter content */}
              <div className={`${getThemeColors()} rounded-lg border border-gray-200 dark:border-gray-700 p-6 mb-6`}>
                {section ? (
                  <div style={getLineHeightStyle()} className={`${getFontSizeClass()} reader-content prose dark:prose-invert max-w-none`}>
                    {Array.isArray(section.content) && section.content.length > 0 ? (
                      <ChapterBlockRenderer content={section.content as any} />
                    ) : (
                      <p className="text-gray-500 italic dark:text-gray-400">{t('social.noContent')}</p>
                    )}
                  </div>
                ) : (
                  <div className="flex justify-center py-8">
                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-500" />
                  </div>
                )}
              </div>

              {/* Ad slot every 3 chapters */}
              {(index + 1) % 3 === 0 && index < allSections.length - 1 && (
                <div className="mb-6">
                  <AdSlot placement="inline" maturityRating={work.maturityRating as any} />
                </div>
              )}
            </div>
          )
        })}

        {/* Sentinel for infinite loading */}
        {!allLoaded && (
          <div ref={sentinelRef} className="flex justify-center py-8">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-500" />
          </div>
        )}

        {/* End of story */}
        {allLoaded && (
          <div className="text-center py-12 border-t border-gray-200 dark:border-gray-700">
            <p className="text-gray-500 text-sm mb-2 dark:text-gray-400">{t('social.endOfStory')}</p>
            <ChapterReactionBar {...({workId: storyId, chapterId: allSections[allSections.length - 1]?.id || initialChapterId} as any)} />
          </div>
        )}

        {/* Comments */}
        <div className="mt-8 mb-16">
          <button
            onClick={() => setShowComments(!showComments)}
            className="text-sm text-blue-500 hover:text-blue-600 underline mb-4 dark:text-blue-400"
          >
            {showComments ? t('social.hideComments') : t('social.showComments')}
          </button>
          {showComments && (
            <CommentSection
              workId={storyId}
              sectionId={allSections[currentVisibleIndex]?.id || initialChapterId}
              canComment={false}
            />
          )}
        </div>
      </div>

      {/* Mobile glossary */}
      <ChapterMobileGlossary
        show={showMobileGlossary}
        onClose={() => setShowMobileGlossary(false)}
        characters={initialCharacters}
        glossaryTerms={initialGlossary}
        onCharacterSelect={(char) => setSelectedCharacterProfile(char)}
      />
    </div>
  )
}
