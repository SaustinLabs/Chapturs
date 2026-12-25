'use client'

import { useState, useEffect, useRef } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import AppLayout from '@/components/AppLayout'
import { useT } from '@/components/I18nProvider'
import ChapterBlockRenderer from '@/components/ChapterBlockRenderer'
import ChapterTopBar from '@/components/ChapterTopBar'
import StickyAudioScrubber from '@/components/StickyAudioScrubber'
import WorkRatingSystem from '@/components/WorkRatingSystem'
import CommentSection from '@/components/CommentSection'
import SelectionActionToolbar from '@/components/SelectionActionToolbar'
import EditSuggestionModal from '@/components/EditSuggestionModal'
import TranslationSubmissionForm from '@/components/TranslationSubmissionForm'
import TranslationPanel from '@/components/TranslationPanel'
import ImageUpload from '@/components/upload/ImageUpload'
import { useToast } from '@/components/ui/Toast'
import { readLocalBookmark, writeLocalBookmark, canResumeBookmark } from '@/lib/readerBookmark'
import CharacterProfileViewModal from '@/components/CharacterProfileViewModal'
import { Work, Section } from '@/types'
import DataService from '@/lib/api/DataService'
import { useSession } from 'next-auth/react'
import { 
  ChevronLeftIcon,
  ChevronRightIcon,
  ListBulletIcon,
  MinusIcon,
  PlusIcon,
  CogIcon,
} from '@heroicons/react/24/outline'
import { MessageSquare, Send, Sparkles, Edit3, Globe, BookOpen } from 'lucide-react'
import ReportButton from '@/components/ReportButton'
import AdSlot from '@/components/ads/AdSlot'
import ChapterReactionBar from '@/components/ChapterReactionBar'
import ChapterReaderSettings from '@/components/ChapterReaderSettings'
import ChapterHeader from '@/components/ChapterHeader'
import ChapterTranslationBanner from '@/components/ChapterTranslationBanner'
import ChapterMobileGlossary from '@/components/ChapterMobileGlossary'
import ContinuousScrollReader from '@/components/ContinuousScrollReader'

interface ReaderCharacter {
  id: string
  name: string
  aliases?: string[]
  allowUserSubmissions?: boolean
  workId?: string
  [key: string]: any
}

interface ReaderGlossaryTerm {
  id?: string
  term: string
  definition: string
  category?: string
  firstMentionedChapter?: number
}

type ReaderTheme = 'auto' | 'paper' | 'night'

interface ReaderSettings {
  fontSize: 'small' | 'medium' | 'large' | 'xl'
  fontFamily: string
  lineHeight: number
  theme: ReaderTheme
  brightness: number
}

interface ReaderPerfMetric {
  variant: 'deferred' | 'immediate'
  storyId: string
  chapterId: string
  msToSecondaryPanels: number
  capturedAt: string
}

const DEFAULT_READER_SETTINGS: ReaderSettings = {
  fontSize: 'medium',
  fontFamily: 'Inter',
  lineHeight: 1.7,
  theme: 'auto',
  brightness: 100,
}

const FONT_FAMILY_OPTIONS = [
  'Inter',
  'Merriweather',
  'Georgia',
  'system-ui',
]

export default function ChapterPage() {
  const { t, locale } = useT()
  const params = useParams()
  const router = useRouter()
  const { data: session, status: sessionStatus } = useSession()
  const storyId = params?.id as string
  const chapterId = params?.chapterId as string
  
  // Detect scroll mode from URL
  const [scrollMode, setScrollMode] = useState(false)
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search)
    setScrollMode(sp.get('mode') === 'scroll')
  }, [])
  
  const [work, setWork] = useState<Work | null>(null)
  const [section, setSection] = useState<Section | null>(null)
  const [allSections, setAllSections] = useState<Section[]>([])
  const [currentSectionIndex, setCurrentSectionIndex] = useState(0)
  const [isBookmarked, setIsBookmarked] = useState(false)
  const [isLiked, setIsLiked] = useState(false)
  const [isSubscribed, setIsSubscribed] = useState(false)
  const [audioEnabled, setAudioEnabled] = useState(false)
  const [currentAudiobookId, setCurrentAudiobookId] = useState<string | null>(null)
  const [currentNarratorName, setCurrentNarratorName] = useState('Official AI Voice')
  const [showChapterList, setShowChapterList] = useState(false)
  const [readingSettings, setReadingSettings] = useState<ReaderSettings>(DEFAULT_READER_SETTINGS)
  const [targetLanguage, setTargetLanguage] = useState('en')
  const [detectedLanguage, setDetectedLanguage] = useState('en') // what we detected on load
  // Click-to-translate: never spend an AI translation request until the reader
  // agrees (or they picked the language explicitly / opened a ?lang= link).
  const [translationPrompt, setTranslationPrompt] = useState<{ lang: string } | null>(null)
  const [translateConsent, setTranslateConsent] = useState<string | null>(null)
  const [translationId, setTranslationId] = useState<string | null>(null)
  const [translationRating, setTranslationRating] = useState<number | null>(null)
  const [showSuggestForm, setShowSuggestForm] = useState(false)
  const [suggestText, setSuggestText] = useState('')
  const [suggestError, setSuggestError] = useState('')
  const [baseSection, setBaseSection] = useState<Section | null>(null)
  const [loading, setLoading] = useState(true)
  const [characters, setCharacters] = useState<ReaderCharacter[]>([])
  const [glossaryTerms, setGlossaryTerms] = useState<ReaderGlossaryTerm[]>([])
  const [selectedText, setSelectedText] = useState('')
  const [selectionPosition, setSelectionPosition] = useState({ top: 0, left: 0 })
  const [fanArtCharacterOptions, setFanArtCharacterOptions] = useState<ReaderCharacter[]>([])
  const [showQuickComment, setShowQuickComment] = useState(false)
  const [quickCommentText, setQuickCommentText] = useState('')
  const [quickCommentError, setQuickCommentError] = useState('')
  const [submittingQuickComment, setSubmittingQuickComment] = useState(false)
  const [showFanArtUploadModal, setShowFanArtUploadModal] = useState(false)
  const [fanArtTargetCharacterId, setFanArtTargetCharacterId] = useState<string | null>(null)
  const [fanArtTargetCharacterName, setFanArtTargetCharacterName] = useState('')
  const [fanArtSubmission, setFanArtSubmission] = useState({
    imageUrl: '',
    artistName: '',
    artistLink: '',
    artistHandle: '',
    notes: ''
  })
  const [fanArtSubmitError, setFanArtSubmitError] = useState('')
  const [fanArtSubmitting, setFanArtSubmitting] = useState(false)
  const [commentsRefreshKey, setCommentsRefreshKey] = useState(0)
  const [showEditSuggestModal, setShowEditSuggestModal] = useState(false)
  const [showTranslationSuggestModal, setShowTranslationSuggestModal] = useState(false)
  const [showTranslationPanel, setShowTranslationPanel] = useState(false)
  const [translationPanelBlockId, setTranslationPanelBlockId] = useState('')
  const [translationPanelAnchorText, setTranslationPanelAnchorText] = useState('')
  const { toast } = useToast()
  const [selectionRects, setSelectionRects] = useState<Array<{ top: number; left: number; width: number; height: number }>>([])
  const [readingProgress, setReadingProgress] = useState(0)
  const [resumeReady, setResumeReady] = useState(false)
  const [showMobileGlossary, setShowMobileGlossary] = useState(false)
  const [mobileGlossaryTab, setMobileGlossaryTab] = useState<'characters' | 'terms'>('characters')
  const [mobileGlossaryQuery, setMobileGlossaryQuery] = useState('')
  const [focusedTerm, setFocusedTerm] = useState('')
  const [selectedCharacterProfile, setSelectedCharacterProfile] = useState<ReaderCharacter | null>(null)
  const [swipeHint, setSwipeHint] = useState('')
  const [showMiniMap, setShowMiniMap] = useState(false)
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false)
  const [showOnboardingHint, setShowOnboardingHint] = useState(false)
  const [showReaderSettingsDrawer, setShowReaderSettingsDrawer] = useState(false)
  const [showDeferredPanels, setShowDeferredPanels] = useState(false)
  const [deferPanelsEnabled, setDeferPanelsEnabled] = useState(true)
  const [lastPerfMs, setLastPerfMs] = useState<number | null>(null)
  const selectionRangeRef = useRef<Range | null>(null)
  const chapterContentRef = useRef<HTMLDivElement | null>(null)
  const swipeStartRef = useRef<{ x: number; y: number; t: number } | null>(null)
  const blockSwipeRef = useRef(false)
  const glossarySheetRef = useRef<HTMLDivElement | null>(null)
  const glossaryDragStartRef = useRef<{ y: number; t: number } | null>(null)
  const chapterOpenStartRef = useRef<number | null>(null)
  const progressSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const firstReaderClaimedRef = useRef(false)
  // Resume bookmark: viewport position within the chapter body (0..1)
  const scrollFractionRef = useRef(0)
  const readingProgressRef = useRef(0)
  const resumeAttemptedRef = useRef(false)
  const resumeSectionIdRef = useRef<string | null>(null)
  const resumeCancelRef = useRef<(() => void) | null>(null)

  // The action toolbar / quick-comment popover are `position: fixed`, so their coordinates
  // must be viewport-relative. (They used to get document coords = rect + scrollY, which put
  // the toolbar scrollY pixels BELOW the highlighted word — off-screen once you scrolled
  // into the chapter body; it only looked right up at the title where scrollY was ~0.)
  const clampSelectionPosition = (top: number, left: number) => {
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1200
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800
    return {
      top: Math.max(8, Math.min(top, vh - 70)),
      left: Math.max(8, Math.min(left, vw - 420)),
    }
  }

  const updateSelectionOverlay = () => {
    if (!selectionRangeRef.current) {
      setSelectionRects([])
      return
    }

    const rects = Array.from(selectionRangeRef.current.getClientRects())
      .filter((rect) => rect.width > 0 && rect.height > 0)
      .map((rect) => ({
        top: rect.top,
        left: rect.left,
        width: rect.width,
        height: rect.height,
      }))

    setSelectionRects(rects)
    if (rects.length > 0) {
      const last = rects[rects.length - 1]
      setSelectionPosition(clampSelectionPosition(last.top + last.height + 10, last.left))
    }
  }

  const triggerHaptic = (pattern: number | number[] = 10) => {
    if (prefersReducedMotion) return
    try {
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(pattern)
      }
    } catch {
      // Ignore unsupported haptic calls.
    }
  }

  useEffect(() => {
    if (typeof window === 'undefined') return
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const apply = () => setPrefersReducedMotion(media.matches)
    apply()
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [])

  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true)

        // Fetch work metadata and section list in parallel (section list is now content-free)
        const [workData, sectionsResponse] = await Promise.all([
          DataService.getWork(storyId),
          fetch(`/api/works/${storyId}/sections`)
        ])

        if (workData) setWork(workData)

        // Load social state (like/bookmark/subscription) — fire in parallel, non-blocking
        if (workData) {
          Promise.all([
            fetch(`/api/likes?workId=${storyId}`).then(r => r.ok ? r.json() : null).catch(() => null),
            fetch(`/api/bookmarks?workId=${storyId}`).then(r => r.ok ? r.json() : null).catch(() => null),
            workData.authorId
              ? fetch(`/api/subscriptions?authorId=${workData.authorId}`).then(r => r.ok ? r.json() : null).catch(() => null)
              : Promise.resolve(null),
          ]).then(([likeData, bookmarkData, subData]) => {
            if (likeData?.data?.liked !== undefined) setIsLiked(likeData.data.liked)
            else if (likeData?.liked !== undefined) setIsLiked(likeData.liked)
            if (bookmarkData?.data?.bookmarked !== undefined) setIsBookmarked(bookmarkData.data.bookmarked)
            else if (bookmarkData?.bookmarked !== undefined) setIsBookmarked(bookmarkData.bookmarked)
            if (subData?.data?.subscribed !== undefined) setIsSubscribed(subData.data.subscribed)
            else if (subData?.subscribed !== undefined) setIsSubscribed(subData.subscribed)
          }).catch(() => {})
        }

        if (sectionsResponse.ok) {
          const responseData = await sectionsResponse.json()
          const sectionsArray = responseData.sections || responseData || []
          setAllSections(sectionsArray)

          const foundMeta = sectionsArray.find((s: Section) => s.id === chapterId)
          if (foundMeta) {
            const chapterNum = foundMeta.chapterNumber || 1

            // Fetch full section content + glossary + characters in parallel
            const [sectionRes, glossaryRes, charactersRes] = await Promise.all([
              fetch(`/api/works/${storyId}/sections/${chapterId}`),
              fetch(`/api/works/${storyId}/glossary?chapter=${chapterNum}`).catch(() => null),
              fetch(`/api/works/${storyId}/characters?chapter=${chapterNum}`).catch(() => null),
            ])

            // Handle glossary
            if (glossaryRes?.ok) {
              const glossaryData = await glossaryRes.json()
              const entries = glossaryData?.entries || []
              setGlossaryTerms(entries)
            }

            // Handle characters
            if (charactersRes?.ok) {
              const charactersData = await charactersRes.json()
              const characters = charactersData?.characters || []
              setCharacters(characters)
            }

            // Handle section content
            if (sectionRes.ok) {
              const sectionData = await sectionRes.json()
              const fullSection = sectionData.section || sectionData
              setBaseSection(fullSection)
              setSection(fullSection)
              const index = sectionsArray.findIndex((s: Section) => s.id === chapterId)
              setCurrentSectionIndex(index)

              try {
                window.localStorage.setItem(`reader-last-chapter-${storyId}`, fullSection.id)
              } catch { /* ignore */ }

              // Persist last-read section (cross-device resume) — omit progress/scroll so
              // the API keeps the saved bookmark when this is the same section instead of
              // wiping it to 0 on every chapter open.
              fetch('/api/reading-progress', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ workId: storyId, sectionId: fullSection.id }),
              }).catch(() => {})

            }
          }
        }
      } catch (error) {
        console.error('Failed to load chapter data:', error)
      } finally {
        setLoading(false)
      }
    }

    if (storyId && chapterId) {
      loadData()
    }
  }, [storyId, chapterId])

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem('reader-settings-v1')
      if (!stored) return
      const parsed = JSON.parse(stored)
      setReadingSettings((prev) => ({
        ...prev,
        fontSize: parsed?.fontSize || prev.fontSize,
        fontFamily: parsed?.fontFamily || prev.fontFamily,
        lineHeight: typeof parsed?.lineHeight === 'number' ? parsed.lineHeight : prev.lineHeight,
        theme: (parsed?.theme as ReaderTheme) || prev.theme,
        brightness: typeof parsed?.brightness === 'number' ? parsed.brightness : prev.brightness,
      }))
    } catch (error) {
      console.error('Failed to restore reader settings:', error)
    }
  }, [])

  // Fetch glossary and character data for inline reader highlights
  useEffect(() => {
    if (!storyId) return
    Promise.all([
      fetch(`/api/works/${storyId}/glossary`).then(r => r.ok ? r.json() : null),
      fetch(`/api/works/${storyId}/characters`).then(r => r.ok ? r.json() : null),
    ]).then(([glossaryData, charactersData]) => {
      if (glossaryData?.entries) {
        (window as any).__CURRENT_GLOSSARY_TERMS__ = glossaryData.entries
      }
      if (charactersData?.characters) {
        (window as any).__CURRENT_CHARACTERS__ = charactersData.characters
      }
    }).catch(() => {})
  }, [storyId])

  useEffect(() => {
    try {
      window.localStorage.setItem(
        'reader-settings-v1',
        JSON.stringify({
          fontSize: readingSettings.fontSize,
          fontFamily: readingSettings.fontFamily,
          lineHeight: readingSettings.lineHeight,
          theme: readingSettings.theme,
          brightness: readingSettings.brightness,
        })
      )
    } catch (error) {
      console.error('Failed to store reader settings:', error)
    }
  }, [readingSettings])

  // Detect user's preferred reading language once on mount.
  // Priority: ?lang= URL param → user profile preference → browser locale → 'en'
  useEffect(() => {
    const SUPPORTED = ['es', 'fr', 'de', 'ja', 'zh', 'pt', 'ko', 'it', 'ru', 'ar']

    const applyLang = (lang: string) => {
      const base = lang.split('-')[0].toLowerCase() // 'zh-TW' → 'zh'
      if (SUPPORTED.includes(base)) {
        setTargetLanguage(base)
        setDetectedLanguage(base)
        return true
      }
      return false
    }

    // Explicit ?lang= link (e.g. from translator profiles / shared links) wins
    const urlLang = new URLSearchParams(window.location.search).get('lang')
    if (urlLang && applyLang(urlLang)) {
      // Explicit ?lang= link is consent to translate.
      setTranslateConsent(urlLang.split('-')[0].toLowerCase())
      return
    }

    // Site language cookie (set by the footer language switcher) beats the
    // browser locale — a Spanish-site visitor on an English book gets the
    // translate prompt in Spanish.
    const readSiteLanguage = () => {
      const m = document.cookie.match(/(?:^|; )chapturs_locale=([^;]+)/)
      return m ? decodeURIComponent(m[1]).split('-')[0].toLowerCase() : ''
    }

    // Try to read user profile preference first (fire-and-forget)
    fetch('/api/user/profile')
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (data?.preferredLanguage && data.preferredLanguage !== 'en') {
          applyLang(data.preferredLanguage)
        } else if (!applyLang(readSiteLanguage())) {
          // Fall back to browser locale
          const browserLang = navigator.language || ''
          applyLang(browserLang)
        }
      })
      .catch(() => {
        // Not signed in or network error — site language cookie, then browser locale
        if (!applyLang(readSiteLanguage())) {
          const browserLang = navigator.language || ''
          applyLang(browserLang)
        }
      })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []) // run once on mount

  // Fetch translated content when targetLanguage changes
  useEffect(() => {
    if (!baseSection || !storyId || !chapterId) return

    // Reset community feedback state when language changes
    setTranslationId(null)
    setTranslationRating(null)
    setShowSuggestForm(false)
    setSuggestText('')
    setSuggestError('')

    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 60000)

    const fetchTranslation = async () => {
      try {
        // Gate: only call the AI-translating endpoint with consent. First look
        // for an existing (human/AI) translation; if none exists, ask the reader.
        if (targetLanguage !== 'en' && translateConsent !== targetLanguage) {
          let choice: string | null = null
          try { choice = localStorage.getItem(`chapturs.translateChoice.${storyId}`) } catch {}
          if (choice === 'no') return
          if (choice !== 'yes') {
            const chk = await fetch(`/api/chapter/${storyId}/${chapterId}/content?lang=${targetLanguage}&check=1`, { signal: controller.signal })
            const cd = chk.ok ? await chk.json().catch(() => null) : null
            if (!cd?.available) {
              setTranslationPrompt({ lang: targetLanguage })
              clearTimeout(timeoutId)
              return
            }
          }
        }
        setTranslationPrompt(null)
        const res = await fetch(`/api/chapter/${storyId}/${chapterId}/content?lang=${targetLanguage}`, {
          signal: controller.signal,
        })
        if (res.ok) {
          const data = await res.json()
          if (data.title && data.content && Array.isArray(data.content) && data.content.length > 0) {
            setSection(prev => ({
              ...baseSection,
              title: data.title,
              content: data.content
            }))
            setTranslationId(data.translationId ?? null)
          } else {
          }
        } else {
          console.error('Translation fetch failed:', res.status)
        }
      } catch (e) {
        if ((e as Error).name === 'AbortError') {
          console.error('Translation fetch timed out after 60 seconds')
        } else {
          console.error('Translation fetch error:', e)
        }
      } finally {
        clearTimeout(timeoutId)
      }
    }

    fetchTranslation()

    return () => {
      clearTimeout(timeoutId)
      controller.abort()
    }
  }, [targetLanguage, baseSection, storyId, chapterId, translateConsent])

  // Explicit language pick from the reader's language menu = consent to translate
  const handleExplicitLanguageChange = (lang: string) => {
    setTranslationPrompt(null)
    setTargetLanguage(lang)
    if (lang !== 'en') {
      setTranslateConsent(lang)
      try { localStorage.setItem(`chapturs.translateChoice.${storyId}`, 'yes') } catch {}
    } else {
      try { localStorage.setItem(`chapturs.translateChoice.${storyId}`, 'no') } catch {}
    }
  }

  useEffect(() => {
    const handleTextSelection = () => {
      const selection = window.getSelection()
      if (!selection || selection.isCollapsed || !selection.toString().trim()) {
        return
      }

      const selectedString = selection.toString().trim()
      const range = selection.getRangeAt(0)
      selectionRangeRef.current = range.cloneRange()

      // Anchor the fixed-position toolbar just under the END of the selection, in viewport coords
      const clientRects = Array.from(range.getClientRects()).filter((r) => r.width > 0 && r.height > 0)
      const lastRect = clientRects[clientRects.length - 1] ?? range.getBoundingClientRect()

      setSelectedText(selectedString)
      setSelectionPosition(clampSelectionPosition(lastRect.bottom + 10, lastRect.left))
      updateSelectionOverlay()

      requestAnimationFrame(() => {
        const activeSelection = window.getSelection()
        if (!activeSelection || !selectionRangeRef.current) return
        activeSelection.removeAllRanges()
        activeSelection.addRange(selectionRangeRef.current)
      })
    }

    globalThis.document.addEventListener('mouseup', handleTextSelection)
    globalThis.document.addEventListener('touchend', handleTextSelection)

    return () => {
      globalThis.document.removeEventListener('mouseup', handleTextSelection)
      globalThis.document.removeEventListener('touchend', handleTextSelection)
    }
  }, [])

  useEffect(() => {
    if (!selectedText || !selectionRangeRef.current) return

    // Re-apply native selection after component rerenders so highlight remains visible.
    requestAnimationFrame(() => {
      restoreSelectionHighlight()
      updateSelectionOverlay()
    })
  }, [selectedText, selectionPosition, showQuickComment])

  useEffect(() => {
    if (!selectedText) return

    const handleViewportChange = () => {
      updateSelectionOverlay()
    }

    window.addEventListener('scroll', handleViewportChange, true)
    window.addEventListener('resize', handleViewportChange)

    return () => {
      window.removeEventListener('scroll', handleViewportChange, true)
      window.removeEventListener('resize', handleViewportChange)
    }
  }, [selectedText])

  useEffect(() => {
    const calculateProgress = () => {
      if (!chapterContentRef.current) return

      const rect = chapterContentRef.current.getBoundingClientRect()
      const viewportHeight = window.innerHeight
      const totalScrollable = rect.height + viewportHeight
      if (totalScrollable <= 0) {
        setReadingProgress(0)
        return
      }

      const travelled = viewportHeight - rect.top
      const nextProgress = Math.min(100, Math.max(0, (travelled / totalScrollable) * 100))
      readingProgressRef.current = nextProgress
      setReadingProgress(nextProgress)

      // Bookmark fraction: where the top of the viewport sits within the
      // scrollable span of the chapter body (0 = start, 1 = end of chapter).
      const docTop = rect.top + window.scrollY
      const scrollSpan = Math.max(1, rect.height - viewportHeight)
      scrollFractionRef.current = Math.min(1, Math.max(0, (window.scrollY - docTop) / scrollSpan))
    }

    calculateProgress()
    window.addEventListener('scroll', calculateProgress, true)
    window.addEventListener('resize', calculateProgress)

    return () => {
      window.removeEventListener('scroll', calculateProgress, true)
      window.removeEventListener('resize', calculateProgress)
    }
  }, [section?.id])

  useEffect(() => {
    if (!storyId || !chapterId || loading) return
    // Hold saves until the resume-bookmark check has resolved, otherwise the
    // initial progress=0 sample overwrites the saved spot before we can jump to it.
    if (!resumeReady) return

    if (progressSaveTimerRef.current) clearTimeout(progressSaveTimerRef.current)

    progressSaveTimerRef.current = setTimeout(() => {
      const progress = Math.round(readingProgress)
      const scrollFraction = Math.round(scrollFractionRef.current * 1000) / 1000
      // Guests: keep the bookmark locally so reading resumes on this device.
      writeLocalBookmark(storyId, { sectionId: chapterId, progress, scrollFraction })
      if (!session?.user?.id) return
      fetch('/api/reading-progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workId: storyId,
          sectionId: chapterId,
          progress,
          scrollFraction,
        }),
      }).catch(() => {})
    }, 1000)

    return () => {
      if (progressSaveTimerRef.current) clearTimeout(progressSaveTimerRef.current)
    }
  }, [readingProgress, resumeReady, session?.user?.id, storyId, chapterId, loading])

  // Count a view only after a short real dwell on the chapter (anti-bot proof-of-read).
  const viewedSectionIdsRef = useRef<Set<string>>(new Set())
  useEffect(() => {
    const sectionId = section?.id
    if (loading || !sectionId || !storyId) return
    if (viewedSectionIdsRef.current.has(sectionId)) return
    let timer: ReturnType<typeof setTimeout> | null = null
    const fire = () => {
      if (viewedSectionIdsRef.current.has(sectionId)) return
      if (document.visibilityState !== 'visible') return
      viewedSectionIdsRef.current.add(sectionId)
      fetch(`/api/works/${storyId}/view`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sectionId, readMs: 3000 }),
      }).catch(() => {})
      // Ad impression for creator revenue, tagged with the language being read
      // so translated reads can credit the fan-translator at settlement.
      if (work?.authorId) {
        fetch('/api/ads/impression', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: 'platform',
            authorId: work.authorId,
            workId: storyId,
            placement: 'inline',
            chapterId: sectionId,
            language: targetLanguage,
          }),
        }).catch(() => {})
      }
    }
    timer = setTimeout(fire, 3000)
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && !viewedSectionIdsRef.current.has(sectionId)) {
        if (timer) clearTimeout(timer)
        timer = setTimeout(fire, 1000)
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      if (timer) clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [loading, section?.id, storyId, work?.authorId, targetLanguage])

  // Record reading sessions for signed-in readers (feeds reader stats, the
  // recommendation signals, and future reading-time revenue pools). Sent via
  // sendBeacon on hide/close/unmount when the reader actually engaged.
  const sessionStartRef = useRef<number | null>(null)
  const maxScrollRef = useRef(0)
  const sessionSentRef = useRef(false)
  useEffect(() => {
    if (!session?.user?.id || !section?.id || !storyId || loading) return
    const sectionId = section.id
    const userId = session.user.id
    sessionStartRef.current = Date.now()
    maxScrollRef.current = 0
    sessionSentRef.current = false
    const totalWords = Math.max(1, Number((section as any).wordCount) || 1000)

    const onScrollTrack = () => {
      const doc = document.documentElement
      const denom = Math.max(1, doc.scrollHeight - window.innerHeight)
      const depth = Math.min(1, Math.max(0, window.scrollY / denom))
      if (depth > maxScrollRef.current) maxScrollRef.current = depth
    }
    window.addEventListener('scroll', onScrollTrack, { passive: true })

    const flush = () => {
      if (sessionSentRef.current || !sessionStartRef.current) return
      sessionSentRef.current = true
      const dur = Math.round((Date.now() - sessionStartRef.current) / 1000)
      const depth = Math.min(1, Math.max(0, maxScrollRef.current))
      // Ignore drive-by opens: need ≥5s on the chapter and some scroll movement.
      if (dur < 5 || depth < 0.02) return
      const vw = window.innerWidth
      const deviceType = vw < 640 ? 'mobile' : vw < 1024 ? 'tablet' : 'desktop'
      const payload = JSON.stringify({
        userId,
        workId: storyId,
        sectionId,
        startTime: new Date(sessionStartRef.current).toISOString(),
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
    }
    const onVisibility = () => { if (document.visibilityState === 'hidden') flush() }
    window.addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('scroll', onScrollTrack)
      window.removeEventListener('pagehide', flush)
      document.removeEventListener('visibilitychange', onVisibility)
      flush()
    }
  }, [session?.user?.id, section?.id, storyId, loading])

  // Flush the bookmark the moment the tab is hidden/closed, so an interruption
  // mid-chapter still resumes at the right line.
  useEffect(() => {
    if (!storyId || !chapterId || !resumeReady) return
    const flush = () => {
      try {
        const progress = Math.round(readingProgressRef.current)
        const scrollFraction = Math.round(scrollFractionRef.current * 1000) / 1000
        writeLocalBookmark(storyId, { sectionId: chapterId, progress, scrollFraction })
        if (!session?.user?.id) return
        const payload = JSON.stringify({ workId: storyId, sectionId: chapterId, progress, scrollFraction })
        navigator.sendBeacon?.('/api/reading-progress', new Blob([payload], { type: 'application/json' }))
      } catch { /* ignore */ }
    }
    const onVisibility = () => { if (document.visibilityState === 'hidden') flush() }
    window.addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('pagehide', flush)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [session?.user?.id, storyId, chapterId, resumeReady])

  // Resume bookmark: on opening a chapter with saved progress, jump back to the
  // exact spot (same fraction of the chapter body). Only for the chapter opened
  // on mount — navigating to the next chapter starts at the top.
  // Cancel the in-flight resume job only when the component unmounts — NOT
  // when a dependency changes (section/session identity changes re-run this
  // effect after the job has started).
  useEffect(() => () => {
    (resumeCancelRef.current)?.()
  }, [])

  useEffect(() => {
    if (loading || !section || scrollMode || sessionStatus === 'loading') return
    if (!storyId || !chapterId) return
    if (resumeSectionIdRef.current === null) resumeSectionIdRef.current = chapterId
    if (resumeAttemptedRef.current || resumeSectionIdRef.current !== chapterId) return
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
      const el = chapterContentRef.current
      if (!el || !target) return false
      const h = el.offsetHeight
      if (h < 200) return false
      const vh = window.innerHeight
      const docTop = el.getBoundingClientRect().top + window.scrollY
      const y = docTop + target.frac * Math.max(1, h - vh)
      window.scrollTo({ top: Math.max(0, Math.round(y)), behavior: 'auto' })
      window.dispatchEvent(new Event('scroll'))
      return true
    }

    const tick = () => {
      if (cancelled || !target) return
      if (apply()) return
      if (++frames < 240) requestAnimationFrame(tick)
    }

    // Resolve the resume bookmark: server-side (signed in) or localStorage
    // (guest / offline fallback), preferring whichever matches this chapter.
    const resolveBookmark = async () => {
      const local = readLocalBookmark(storyId)
      if (session?.user?.id) {
        try {
          const r = await fetch(`/api/reading-progress?workId=${storyId}`)
          const data = r.ok ? await r.json() : null
          if (canResumeBookmark(data, chapterId)) return data
        } catch { /* fall through to local */ }
      }
      if (canResumeBookmark(local, chapterId)) return local
      return null
    }

    resolveBookmark()
      .then((data) => {
        if (cancelled) return
        if (data && canResumeBookmark(data, chapterId)) {
          target = { frac: data.scrollFraction }
          requestAnimationFrame(tick)
          toast.info('Resumed where you left off')
        }
      })
      .catch(() => {})
      .finally(() => {
        // Allow periodic bookmark saves to resume once the jump had its chance.
        if (!cancelled) readyTimer = setTimeout(() => setResumeReady(true), target ? 900 : 0)
      })

    return () => { /* cleanup happens on unmount via resumeCancelRef */ }
  }, [loading, section, scrollMode, session?.user?.id, sessionStatus, storyId, chapterId])

  useEffect(() => {
    if (loading || !section) return
    if (window.location.hash !== '#comments') return

    const timeout = setTimeout(() => {
      const commentsEl = document.getElementById('comments')
      commentsEl?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 60)

    return () => clearTimeout(timeout)
  }, [loading, section])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const params = new URLSearchParams(window.location.search)
    if (params.get('deferPanels') === '0') {
      setDeferPanelsEnabled(false)
    }
  }, [])

  useEffect(() => {
    chapterOpenStartRef.current = performance.now()
    firstReaderClaimedRef.current = false
    setLastPerfMs(null)
  }, [storyId, chapterId])

  // "First Reader" achievement (#101): claim when a signed-in reader has dwelled
  // >= 60s and scrolled >= 50% on a chapter published in the last 5 minutes.
  useEffect(() => {
    if (!session?.user?.id || !chapterId) return

    const attempt = () => {
      if (firstReaderClaimedRef.current) return
      const dwellMs = performance.now() - (chapterOpenStartRef.current ?? performance.now())
      if (dwellMs < 60_000 || readingProgress < 50) return
      firstReaderClaimedRef.current = true
      fetch('/api/achievements/claim-first-reader', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chapterId,
          dwellMs: Math.round(dwellMs),
          scrollPercent: Math.round(readingProgress),
        }),
      }).catch(() => {})
    }

    attempt()
    const interval = setInterval(attempt, 5000)
    return () => clearInterval(interval)
  }, [chapterId, session?.user?.id, readingProgress])

  useEffect(() => {
    if (!storyId || allSections.length === 0) return

    const prevSection = allSections[currentSectionIndex - 1]
    const nextSection = allSections[currentSectionIndex + 1]
    const sectionsToPrefetch = [prevSection, nextSection].filter(Boolean) as Section[]

    sectionsToPrefetch.forEach((sec) => {
      router.prefetch(`/story/${storyId}/chapter/${sec.id}`)
    })
  }, [allSections, currentSectionIndex, router, storyId])

  useEffect(() => {
    if (loading || !section?.id) return

    if (!deferPanelsEnabled) {
      setShowDeferredPanels(true)
      return
    }

    setShowDeferredPanels(false)

    let cancelled = false
    const enable = () => {
      if (!cancelled) setShowDeferredPanels(true)
    }

    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      const idleId = (window as any).requestIdleCallback(enable, { timeout: 1200 })
      return () => {
        cancelled = true
        if ((window as any).cancelIdleCallback) {
          (window as any).cancelIdleCallback(idleId)
        }
      }
    }

    const timeout = (window as any).setTimeout(enable, 700)
    return () => {
      cancelled = true
      window.clearTimeout(timeout)
    }
  }, [deferPanelsEnabled, loading, section?.id])

  useEffect(() => {
    if (!showDeferredPanels) return
    if (!chapterOpenStartRef.current) return

    const elapsed = Math.round(performance.now() - chapterOpenStartRef.current)
    setLastPerfMs(elapsed)

    const metric: ReaderPerfMetric = {
      variant: deferPanelsEnabled ? 'deferred' : 'immediate',
      storyId,
      chapterId,
      msToSecondaryPanels: elapsed,
      capturedAt: new Date().toISOString(),
    }

    try {
      const key = 'reader-perf-metrics-v1'
      const raw = window.localStorage.getItem(key)
      const existing = raw ? (JSON.parse(raw) as ReaderPerfMetric[]) : []
      const next = [...existing, metric].slice(-40)
      window.localStorage.setItem(key, JSON.stringify(next))
    } catch {
      // ignore storage errors
    }
  }, [chapterId, deferPanelsEnabled, showDeferredPanels, storyId])

  useEffect(() => {
    const handleOpenGlossaryEvent = (event: Event) => {
      const customEvent = event as CustomEvent
      const detail = customEvent?.detail || {}
      setShowMobileGlossary(true)
      triggerHaptic([10, 30, 10])

      if (detail.type === 'term') {
        setMobileGlossaryTab('terms')
        if (detail.term) {
          setFocusedTerm(detail.term)
          setMobileGlossaryQuery(detail.term)
        }
      } else {
        setMobileGlossaryTab('characters')
        if (detail.characterName) {
          setMobileGlossaryQuery(detail.characterName)
        }
      }
    }

    window.addEventListener('reader-open-mobile-glossary', handleOpenGlossaryEvent as EventListener)
    return () => {
      window.removeEventListener('reader-open-mobile-glossary', handleOpenGlossaryEvent as EventListener)
    }
  }, [])

  useEffect(() => {
    const isSwipeBlocked = () => {
      return (
        showChapterList ||
        showQuickComment ||
        showFanArtUploadModal ||
        showMobileGlossary ||
        showReaderSettingsDrawer ||
        showOnboardingHint ||
        fanArtCharacterOptions.length > 0 ||
        Boolean(selectedCharacterProfile)
      )
    }

    const shouldIgnoreTarget = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false
      const interactive = target.closest('input, textarea, button, a, select, [role="button"], [contenteditable="true"]')
      return Boolean(interactive)
    }

    const handleTouchStart = (event: TouchEvent) => {
      if (event.touches.length !== 1) return
      if (window.innerWidth >= 1024) return

      const touch = event.touches[0]
      swipeStartRef.current = { x: touch.clientX, y: touch.clientY, t: Date.now() }
      blockSwipeRef.current = shouldIgnoreTarget(event.target) || isSwipeBlocked()
    }

    const handleTouchEnd = (event: TouchEvent) => {
      if (!swipeStartRef.current || blockSwipeRef.current) {
        swipeStartRef.current = null
        blockSwipeRef.current = false
        return
      }

      if (event.changedTouches.length !== 1) return

      const touch = event.changedTouches[0]
      const dx = touch.clientX - swipeStartRef.current.x
      const dy = touch.clientY - swipeStartRef.current.y
      const dt = Date.now() - swipeStartRef.current.t

      swipeStartRef.current = null

      if (dt > 700) return
      if (Math.abs(dx) < 72) return
      if (Math.abs(dx) < Math.abs(dy) * 1.4) return

      if (dx < 0) {
        if (currentSectionIndex < allSections.length - 1) {
          triggerHaptic(12)
          goToNext()
        } else {
          setSwipeHint('You are on the last chapter')
          triggerHaptic([8, 30, 8])
        }
        return
      }

      if (dx > 0) {
        if (currentSectionIndex > 0) {
          triggerHaptic(12)
          goToPrevious()
        } else {
          setSwipeHint('You are on the first chapter')
          triggerHaptic([8, 30, 8])
        }
      }
    }

    window.addEventListener('touchstart', handleTouchStart, { passive: true })
    window.addEventListener('touchend', handleTouchEnd, { passive: true })

    return () => {
      window.removeEventListener('touchstart', handleTouchStart)
      window.removeEventListener('touchend', handleTouchEnd)
    }
  }, [
    allSections.length,
    currentSectionIndex,
    fanArtCharacterOptions.length,
    selectedCharacterProfile,
    showChapterList,
    showFanArtUploadModal,
    showMobileGlossary,
    showOnboardingHint,
    showReaderSettingsDrawer,
    showQuickComment,
  ])

  useEffect(() => {
    if (!swipeHint) return
    const timeout = setTimeout(() => setSwipeHint(''), 1500)
    return () => clearTimeout(timeout)
  }, [swipeHint])

  useEffect(() => {
    if (loading || !section) return
    try {
      const seen = window.localStorage.getItem('reader-onboarding-v1')
      if (!seen) {
        const timeout = setTimeout(() => setShowOnboardingHint(true), 900)
        return () => clearTimeout(timeout)
      }
    } catch {
      // ignore storage errors
    }
  }, [loading, section])

  const dismissOnboarding = () => {
    setShowOnboardingHint(false)
    try { window.localStorage.setItem('reader-onboarding-v1', '1') } catch {}
  }

  const clearSelection = () => {
    selectionRangeRef.current = null
    setSelectedText('')
    setSelectionRects([])
    setShowQuickComment(false)
    setQuickCommentError('')
  }

  const restoreSelectionHighlight = () => {
    const activeSelection = window.getSelection()
    if (!activeSelection || !selectionRangeRef.current) return
    activeSelection.removeAllRanges()
    activeSelection.addRange(selectionRangeRef.current)
  }

  const submitQuickComment = async () => {
    const content = quickCommentText.trim()
    if (!content) {
      setQuickCommentError('Please write a comment first.')
      return
    }

    if (!session?.user?.id) {
      setQuickCommentError('Please sign in to comment.')
      return
    }

    setSubmittingQuickComment(true)
    setQuickCommentError('')

    try {
      const quotedPrefix = selectedText ? `"${selectedText}"\n\n` : ''
      const response = await fetch(`/api/works/${storyId}/comments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          sectionId: chapterId,
          content: `${quotedPrefix}${content}`
        })
      })

      const data = await response.json()
      if (!response.ok) {
        setQuickCommentError(data?.error || 'Failed to post comment.')
        return
      }

      setShowQuickComment(false)
      setQuickCommentText('')
      setSelectedText('')
      setCommentsRefreshKey((value) => value + 1)
    } catch (error) {
      console.error('Failed to submit quick comment:', error)
      setQuickCommentError('Failed to post comment. Please try again.')
    } finally {
      setSubmittingQuickComment(false)
    }
  }

  const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9\s]/g, '').trim()

  const openFanArtUploadModal = (characterName: string, characterId?: string) => {
    setFanArtTargetCharacterName(characterName)
    setFanArtTargetCharacterId(characterId || null)
    setFanArtSubmitError('')
    setFanArtSubmission({
      imageUrl: '',
      artistName: '',
      artistLink: '',
      artistHandle: '',
      notes: ''
    })
    setShowFanArtUploadModal(true)
  }

  const submitFanArt = async () => {
    if (!session?.user?.id) {
      setFanArtSubmitError('Please sign in to submit fan art.')
      return
    }

    if (!fanArtSubmission.imageUrl || !fanArtSubmission.artistName.trim()) {
      setFanArtSubmitError('Image and artist name are required.')
      return
    }

    if (!fanArtTargetCharacterName.trim() && !fanArtTargetCharacterId) {
      setFanArtSubmitError('Character name is required.')
      return
    }

    setFanArtSubmitting(true)
    setFanArtSubmitError('')

    try {
      const response = await fetch(`/api/works/${storyId}/fanart`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          sectionId: chapterId,
          selectedText,
          characterId: fanArtTargetCharacterId,
          characterName: fanArtTargetCharacterName.trim(),
          ...fanArtSubmission
        })
      })

      const data = await response.json()
      if (!response.ok) {
        setFanArtSubmitError(data?.error || 'Failed to submit fan art.')
        return
      }

      setShowFanArtUploadModal(false)
      setFanArtCharacterOptions([])
      clearSelection()
      toast.success(data?.message || 'Fan art submitted. The author will review it.')
    } catch (error) {
      console.error('Fan art submission failed:', error)
      setFanArtSubmitError('Failed to submit fan art. Please try again.')
    } finally {
      setFanArtSubmitting(false)
    }
  }

  const resolveCharacterFromSelection = () => {
    const selected = normalize(selectedText)
    if (!selected) return null

    return (
      characters.find((char) => {
        const directMatch = normalize(char.name || '') === selected
        const aliasMatch = Array.isArray(char.aliases)
          ? char.aliases.some((alias) => normalize(alias) === selected)
          : false
        return directMatch || aliasMatch
      }) || null
    )
  }

  const getFuzzyCharacterMatches = () => {
    const selected = normalize(selectedText)
    if (!selected) return []
    const selectedTokens = selected.split(/\s+/).filter(Boolean)

    return characters
      .map((char) => {
        const candidateNames = [char.name, ...(char.aliases || [])].filter(Boolean)
        const bestScore = candidateNames.reduce((score, rawCandidate) => {
          const candidate = normalize(rawCandidate)
          if (!candidate) return score

          if (candidate === selected) return Math.max(score, 1)
          if (candidate.includes(selected) || selected.includes(candidate)) return Math.max(score, 0.78)

          const candidateTokens = candidate.split(/\s+/).filter(Boolean)
          const overlap = selectedTokens.filter((token) => candidateTokens.includes(token)).length
          if (overlap > 0) {
            const tokenScore = overlap / Math.max(selectedTokens.length, candidateTokens.length)
            return Math.max(score, tokenScore * 0.72)
          }

          return score
        }, 0)

        return { char, score: bestScore }
      })
      .filter((entry) => entry.score >= 0.55)
      .sort((a, b) => b.score - a.score)
      .slice(0, 5)
      .map((entry) => entry.char)
  }

  const handleFanArtIntent = () => {
    const matched = resolveCharacterFromSelection()
    if (matched) {
      openFanArtUploadModal(matched.name, matched.id)
      return
    }

    const fuzzy = getFuzzyCharacterMatches()
    if (fuzzy.length === 1) {
      openFanArtUploadModal(fuzzy[0].name, fuzzy[0].id)
      return
    }

    if (fuzzy.length > 1) {
      setFanArtCharacterOptions(fuzzy)
      return
    }

    if (selectedText.trim()) {
      openFanArtUploadModal(selectedText.trim())
      return
    }

    toast.warning('No matching character found. Try selecting the exact character name.')
  }

  const navigateToSection = (newIndex: number) => {
    if (newIndex >= 0 && newIndex < allSections.length) {
      const newSection = allSections[newIndex]
      triggerHaptic(14)
      router.push(`/story/${storyId}/chapter/${newSection.id}`)
    }
  }

  const goToPrevious = () => {
    navigateToSection(currentSectionIndex - 1)
  }

  const goToNext = () => {
    navigateToSection(currentSectionIndex + 1)
  }

  const getFontSizeClass = () => {
    switch (readingSettings.fontSize) {
      case 'small': return 'text-sm'
      case 'large': return 'text-lg'
      case 'xl': return 'text-xl'
      default: return 'text-base'
    }
  }

  const getLineHeightStyle = () => ({
    lineHeight: readingSettings.lineHeight,
    fontFamily: readingSettings.fontFamily,
  })

  const getReaderContainerClasses = () => {
    if (readingSettings.theme === 'paper') {
      return 'bg-amber-50 dark:bg-amber-100 border-amber-200 dark:border-amber-200'
    }
    if (readingSettings.theme === 'night') {
      return 'bg-slate-950 border-slate-800'
    }
    return 'bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700'
  }

  const getReaderTextColorClasses = () => {
    if (readingSettings.theme === 'night') {
      return 'text-slate-100'
    }
    if (readingSettings.theme === 'paper') {
      return 'text-amber-950'
    }
    return 'text-gray-900 dark:text-gray-100'
  }

  const shiftFontSize = (direction: -1 | 1) => {
    const options = ['small', 'medium', 'large', 'xl'] as const
    const currentIndex = options.indexOf(readingSettings.fontSize as (typeof options)[number])
    const safeIndex = currentIndex === -1 ? 1 : currentIndex
    const nextIndex = Math.max(0, Math.min(options.length - 1, safeIndex + direction))

    setReadingSettings((prev) => ({
      ...prev,
      fontSize: options[nextIndex]
    }))
    triggerHaptic(8)
  }

  const jumpToChapterPercent = (percent: number) => {
    if (!chapterContentRef.current) return
    const rect = chapterContentRef.current.getBoundingClientRect()
    const chapterTop = window.scrollY + rect.top
    const target = chapterTop + chapterContentRef.current.offsetHeight * percent - 90
    window.scrollTo({ top: Math.max(0, target), behavior: 'smooth' })
    setSwipeHint(`Jumped to ${Math.round(percent * 100)}%`)
    triggerHaptic([8, 24, 8])
  }

  const resetReaderSettings = () => {
    setReadingSettings(DEFAULT_READER_SETTINGS)
    triggerHaptic([8, 20, 8])
  }

  const shiftLineHeight = (direction: -1 | 1) => {
    setReadingSettings((prev) => {
      const nextValue = Math.max(1.35, Math.min(2.15, Number((prev.lineHeight + direction * 0.1).toFixed(2))))
      return {
        ...prev,
        lineHeight: nextValue,
      }
    })
    triggerHaptic(8)
  }

  const filteredCharacters = characters.filter((character) => {
    if (!mobileGlossaryQuery.trim()) return true
    const query = mobileGlossaryQuery.toLowerCase()
    return (
      character.name?.toLowerCase().includes(query) ||
      (character.aliases || []).some((alias) => alias.toLowerCase().includes(query))
    )
  })

  const filteredTerms = glossaryTerms.filter((term) => {
    if (!mobileGlossaryQuery.trim()) return true
    const query = mobileGlossaryQuery.toLowerCase()
    return (
      term.term?.toLowerCase().includes(query) ||
      term.definition?.toLowerCase().includes(query) ||
      term.category?.toLowerCase().includes(query)
    )
  })

  if (loading) {
    return (
      <AppLayout>
        <div className="flex justify-center items-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
        </div>
      </AppLayout>
    )
  }

  if (!work || !section) {
    return (
      <AppLayout>
        <div className="flex flex-col items-center justify-center h-64 text-center px-4">
          <BookOpen className="w-12 h-12 text-gray-600 mb-3 dark:text-gray-400" />
          <h2 className="text-lg font-semibold text-white mb-1">{t('reader.chapterNotFound')}</h2>
          <p className="text-sm text-gray-500 mb-4 dark:text-gray-400">
            {t('reader.chapterRemoved')}
          </p>
          <Link
            href={`/story/${storyId}`}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm"
          >
            Back to story
          </Link>
        </div>
      </AppLayout>
    )
  }

  // Continuous scroll mode
  if (scrollMode) {
    return (
      <ContinuousScrollReader
        storyId={storyId}
        initialChapterId={chapterId}
        work={work}
        allSections={allSections}
        initialSection={section}
        initialGlossary={glossaryTerms}
        initialCharacters={characters}
        onTogglePaginated={() => {
          router.replace(`/story/${storyId}/chapter/${chapterId}`)
          setScrollMode(false)
        }}
      />
    )
  }

  // Paginated mode (original)

  return (
    <AppLayout>
      {/* Fan Content Top Bar */}
      <ChapterTopBar
        workId={storyId}
        chapterId={chapterId}
        isBookmarked={isBookmarked}
        isLiked={isLiked}
        isSubscribed={isSubscribed}
        onBookmark={async () => {
          const next = !isBookmarked
          setIsBookmarked(next)
          try {
            const res = await fetch('/api/bookmarks', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ workId: storyId }),
            })
            const data = await res.json()
            const actual = data?.data?.bookmarked ?? data?.bookmarked
            if (actual !== undefined) setIsBookmarked(actual)
          } catch { setIsBookmarked(!next) }
        }}
        onLike={async () => {
          const next = !isLiked
          setIsLiked(next)
          try {
            const res = await fetch('/api/likes', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ workId: storyId }),
            })
            const data = await res.json()
            const actual = data?.data?.liked ?? data?.liked
            if (actual !== undefined) setIsLiked(actual)
          } catch { setIsLiked(!next) }
        }}
        onSubscribe={async () => {
          if (!work?.authorId) return
          const next = !isSubscribed
          setIsSubscribed(next)
          try {
            const res = await fetch('/api/subscriptions', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ authorId: work.authorId }),
            })
            const data = await res.json()
            const actual = data?.data?.subscribed ?? data?.subscribed
            if (!res.ok) setIsSubscribed(!next)
            else if (actual !== undefined) setIsSubscribed(actual)
          } catch { setIsSubscribed(!next) }
        }}
        audioEnabled={audioEnabled}
        onAudioToggle={() => setAudioEnabled(!audioEnabled)}
        targetLanguage={targetLanguage}
        onTargetLanguageChange={handleExplicitLanguageChange}
        onOpenSettings={() => setShowReaderSettingsDrawer(true)}
        onOpenGlossary={() => {
          setMobileGlossaryTab('characters')
          setShowMobileGlossary(true)
          triggerHaptic(10)
        }}
      />

      {/* Sticky Audio Scrubber (shown when audio is enabled) */}
      {audioEnabled && currentAudiobookId && (
        <StickyAudioScrubber
          audiobookId={currentAudiobookId}
          workId={storyId}
          chapterId={chapterId}
          narratorName={currentNarratorName}
          onMinimize={() => setAudioEnabled(false)}
          onNarratorChange={() => {
            // This would open the audiobook selector menu
            // For now, just a placeholder
          }}
        />
      )}

      <div className="max-w-2xl mx-auto pb-28 md:pb-0">
        {/* Slim sticky reading progress bar */}
        <div className="sticky top-14 z-20 -mx-3 sm:-mx-4 md:mx-0">
          <div className="h-[3px] bg-gray-200/60 dark:bg-gray-700/60">
            <div
              className="h-[3px] bg-gradient-to-r from-blue-500 to-emerald-500 transition-all duration-200"
              style={{ width: `${readingProgress}%` }}
            />
          </div>
        </div>

        {selectionRects.length > 0 && (
          <div className="pointer-events-none fixed inset-0 z-30">
            {selectionRects.map((rect, index) => (
              <div
                key={`selection-rect-${index}`}
                className="absolute rounded-sm"
                style={{
                  top: rect.top,
                  left: rect.left,
                  width: rect.width,
                  height: rect.height,
                  background: 'rgba(59, 130, 246, 0.22)',
                  boxShadow: 'inset 0 -2px 0 rgba(37, 99, 235, 0.65)'
                }}
              />
            ))}
          </div>
        )}

        {/* Chapter Header */}
        <ChapterHeader
          storyId={storyId}
          chapterId={chapterId}
          workTitle={work.title}
          chapterNumber={section.chapterNumber}
          chapterTitle={section.title}
          targetLanguage={targetLanguage}
          detectedLanguage={detectedLanguage}
          translationId={translationId}
          translationRating={translationRating}
          fontSize={readingSettings.fontSize}
          showChapterList={showChapterList}
          onBack={() => router.push(`/story/${storyId}`)}
          onScrollMode={() => {
            router.replace(`/story/${storyId}/chapter/${chapterId}?mode=scroll`)
            setScrollMode(true)
          }}
          onToggleChapterList={() => setShowChapterList(!showChapterList)}
          onShiftFontSize={shiftFontSize}
          onOpenSettings={() => setShowReaderSettingsDrawer(true)}
          onRevertToOriginal={() => {
            setTargetLanguage('en')
            setDetectedLanguage('en')
            setTranslationId(null)
            setTranslationRating(null)
          }}
          onSuggestionSubmit={async (text) => {
            if (!translationId) return
            const res = await fetch(`/api/fan-translations/${translationId}/suggest`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ suggestedText: text }),
            })
            if (!res.ok) {
              const d = await res.json()
              throw new Error(d.error || 'Failed to submit')
            }
          }}
        />

        {/* Click-to-translate prompt — shown when the reader's language differs
            from the chapter language and no translation exists yet. */}
        {translationPrompt && (
          <div className="mb-4 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-900/30 p-4 flex flex-col sm:flex-row sm:items-center gap-3">
            <p className="flex-1 text-sm text-blue-900 dark:text-blue-100">
              {t('translation.promptTitle', {
                lang: (() => {
                  try { return new Intl.DisplayNames([locale], { type: 'language' }).of(translationPrompt.lang) || translationPrompt.lang }
                  catch { return translationPrompt.lang }
                })(),
              })}
              <span className="block text-xs opacity-70 mt-0.5">{t('translation.promptNote')}</span>
            </p>
            <div className="flex gap-2 shrink-0">
              <button
                onClick={() => {
                  try { localStorage.setItem(`chapturs.translateChoice.${storyId}`, 'yes') } catch {}
                  setTranslateConsent(translationPrompt.lang)
                  setTranslationPrompt(null)
                }}
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors"
              >
                {t('translation.promptTranslate')}
              </button>
              <button
                onClick={() => {
                  try { localStorage.setItem(`chapturs.translateChoice.${storyId}`, 'no') } catch {}
                  setTranslationPrompt(null)
                  setTargetLanguage('en')
                  setDetectedLanguage('en')
                  setTranslationId(null)
                }}
                className="px-3 py-1.5 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 rounded-lg text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
              >
                {t('translation.promptReadOriginal')}
              </button>
            </div>
          </div>
        )}

        {/* Chapter List Dropdown */}
        {showChapterList && (
          <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 mb-6 max-h-96 overflow-y-auto">
            <div className="p-4 border-b border-gray-200 dark:border-gray-700">
              <h3 className="font-semibold text-gray-900 dark:text-white">{t('reader.allChapters')}</h3>
            </div>
            <div className="divide-y divide-gray-200 dark:divide-gray-700">
              {allSections.map((sec, index) => (
                <button
                  key={sec.id}
                  onClick={() => {
                    setShowChapterList(false)
                    navigateToSection(index)
                  }}
                  className={`w-full text-left p-4 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors ${
                    sec.id === section.id ? 'bg-blue-50 dark:bg-blue-900/20' : ''
                  }`}
                >
                  <div className="font-medium text-gray-900 dark:text-white">
                    {t('reader.chapter', { n: sec.chapterNumber ?? '', title: sec.title })}
                  </div>
                  <div className="text-sm text-gray-500 dark:text-gray-400">
                    {t('reader.words', { count: sec.wordCount })} • {sec.publishedAt ? new Date(sec.publishedAt).toLocaleDateString() : t('reader.draft')}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Chapter Content */}
        <div
          ref={chapterContentRef}
          className={`rounded-lg border p-8 mb-6 ${getReaderContainerClasses()}`}
          style={{ filter: `brightness(${readingSettings.brightness}%)` }}
        >
          <div
            className={`${getFontSizeClass()} ${getReaderTextColorClasses()}`}
            style={getLineHeightStyle()}
          >
            <ChapterBlockRenderer 
              content={Array.isArray(section.content) ? section.content : []}
            />
          </div>
        </div>

        {/* Ad unit — shown between chapter content and nav footer */}
        {work && (
          <AdSlot
            placement="inline"
            maturityRating={(
              { general: 'G', teen: 'PG', mature: 'PG-13', adult: 'R' } as const
            )[work.maturityRating as string] ?? 'PG'}
            className="my-4"
          />
        )}

        {/* Chapter reaction bar */}
        <ChapterReactionBar workId={storyId} sectionId={chapterId} />

        {/* Navigation Footer */}
        <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
          <div className="flex items-center justify-between">
            <button
              onClick={goToPrevious}
              disabled={currentSectionIndex === 0}
              className="flex items-center space-x-2 px-4 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronLeftIcon className="w-5 h-5" />
              <span>{t('reader.prev')}</span>
            </button>

            <div className="text-center">
              <div className="text-sm text-gray-500 dark:text-gray-400">
                {t('reader.chapterOf', { n: currentSectionIndex + 1, total: allSections.length })}
              </div>
              <div className="text-xs text-gray-400 dark:text-gray-400 mt-1">
                {t('reader.words', { count: section.wordCount })}
              </div>
            </div>

            <button
              onClick={goToNext}
              disabled={currentSectionIndex === allSections.length - 1}
              className="flex items-center space-x-2 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
            >
              <span>{t('reader.next')}</span>
              <ChevronRightIcon className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mt-4 mb-12 bg-gray-200 dark:bg-gray-700 rounded-full h-2">
          <div
            className="bg-blue-500 h-2 rounded-full transition-all duration-300"
            style={{ width: `${((currentSectionIndex + 1) / allSections.length) * 100}%` }}
          ></div>
        </div>

        {/* Rating Section */}
        {showDeferredPanels ? (
          <>
            <div className="max-w-2xl mx-auto mt-12 mb-24">
              <WorkRatingSystem workId={storyId} />
            </div>

            <div id="comments" className="max-w-2xl mx-auto mt-12 mb-24 scroll-mt-24">
              <CommentSection
                key={`chapter-comments-${commentsRefreshKey}`}
                workId={storyId}
                sectionId={chapterId}
                canComment={Boolean(session?.user?.id)}
                currentUserId={session?.user?.id}
                isCreator={Boolean(session?.user?.id && (work as any)?.author?.user?.id === session.user.id)}
              />
            </div>
          </>
        ) : (
          <div className="max-w-2xl mx-auto mt-12 mb-24 space-y-4">
            <div className="h-24 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-100 dark:bg-gray-800 animate-pulse" />
            <div className="h-48 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-100 dark:bg-gray-800 animate-pulse" />
          </div>
        )}

        <SelectionActionToolbar
          visible={Boolean(selectedText)}
          position={selectionPosition}
          actions={[
            {
              id: 'comment',
              label: 'Comment',
              icon: <MessageSquare size={14} />,
              onClick: () => {
                if (!session?.user?.id) {
                  const commentsEl = document.getElementById('comments')
                  if (commentsEl) {
                    window.history.replaceState(null, '', '#comments')
                    commentsEl.scrollIntoView({ behavior: 'smooth', block: 'start' })
                  }
                  return
                }

                setQuickCommentError('')
                setShowQuickComment(true)
                triggerHaptic(10)
                requestAnimationFrame(restoreSelectionHighlight)
              },
              variant: 'primary'
            },
            {
              id: 'suggest-edit',
              label: (() => {
                const isViewingTranslation = targetLanguage !== (work?.languages?.[0] || 'en')
                return isViewingTranslation ? 'Suggest Edit (Original)' : 'Suggest Edit'
              })(),
              icon: <Edit3 size={14} />,
              onClick: () => {
                triggerHaptic(10)
                setShowEditSuggestModal(true)
                requestAnimationFrame(restoreSelectionHighlight)
              }
            },
            // Always available: Work.languages is never populated (stays []) so
            // gating on it hid this action for every work in production.
            {
              id: 'suggest-translation',
              label: 'Suggest Translation',
              icon: <Globe size={14} />,
              onClick: () => {
                triggerHaptic(10)
                setTranslationPanelBlockId(section?.id || chapterId)
                setTranslationPanelAnchorText(selectedText)
                setShowTranslationPanel(true)
                clearSelection()
              },
              variant: (() => {
                const isViewingTranslation = targetLanguage !== (work?.languages?.[0] || 'en')
                return isViewingTranslation ? ('primary' as const) : undefined
              })()
            },
            {
              id: 'fan-art',
              label: 'Submit Art',
              icon: <Sparkles size={14} />,
              onClick: () => {
                triggerHaptic(10)
                handleFanArtIntent()
              },
              variant: 'primary',
              className: 'bg-emerald-600 hover:bg-emerald-700 border border-emerald-600'
            }
          ]}
          onClose={clearSelection}
        />

          {showEditSuggestModal && selectedText && (
            <div className="fixed inset-0 bg-black/20 z-50 flex items-start justify-center pt-20">
              <EditSuggestionModal
                blockId={section?.id || chapterId}
                chapterId={chapterId}
                workId={storyId}
                selectedText={selectedText}
                currentUserId={session?.user?.id}
                currentUserName={session?.user?.name || undefined}
                onClose={() => {
                  setShowEditSuggestModal(false)
                  clearSelection()
                }}
                position={selectionPosition}
              />
            </div>
          )}

          {showTranslationSuggestModal && (
            <TranslationSubmissionForm
              workId={storyId}
              chapterId={chapterId}
              onClose={() => setShowTranslationSuggestModal(false)}
              onSuccess={() => {
                setShowTranslationSuggestModal(false)
                clearSelection()
              }}
            />
          )}

          {showTranslationPanel && (
            <div className="fixed inset-y-0 right-0 z-50 w-[min(420px,100vw)] shadow-2xl flex flex-col bg-white dark:bg-gray-900">
              <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 dark:border-gray-700 flex-shrink-0">
                <span className="text-sm font-semibold text-gray-700 dark:text-gray-200">Translation Suggestions</span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setShowTranslationSuggestModal(true)}
                    className="text-xs text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    Submit full chapter
                  </button>
                  <button
                    onClick={() => setShowTranslationPanel(false)}
                    className="p-1 text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 dark:text-gray-400"
                  >
                    <span aria-hidden>✕</span>
                  </button>
                </div>
              </div>
              <div className="flex-1 overflow-y-auto">
                <TranslationPanel
                  blockId={translationPanelBlockId}
                  chapterId={chapterId}
                  sentences={[]}
                  currentLanguage={work?.languages?.[0] || 'en'}
                  targetLanguage={targetLanguage !== (work?.languages?.[0] || 'en') ? targetLanguage : 'en'}
                  userId={session?.user?.id}
                  initialHighlightedText={translationPanelAnchorText}
                  translationId={translationId}
                  onLanguageChange={handleExplicitLanguageChange}
                />
              </div>
            </div>
          )}

        {showQuickComment && Boolean(selectedText) && (
          <div
            className="fixed z-[60] w-[min(380px,90vw)] bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg shadow-xl p-3 text-gray-900 dark:text-gray-100"
            style={{ top: Math.min(selectionPosition.top + 46, (typeof window !== 'undefined' ? window.innerHeight : 800) - 260), left: selectionPosition.left }}
          >
            <div className="text-xs text-gray-700 dark:text-gray-300 mb-2 line-clamp-2">"{selectedText}"</div>
            <textarea
              value={quickCommentText}
              onChange={(event) => setQuickCommentText(event.target.value)}
              placeholder="Write your comment..."
              rows={4}
              maxLength={5000}
              className="w-full px-3 py-2 text-sm text-gray-900 dark:text-gray-100 placeholder:text-gray-500 dark:placeholder:text-gray-400 bg-white dark:bg-gray-900 border border-gray-400 dark:border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <div className="mt-1 text-[11px] text-gray-600 dark:text-gray-400">{quickCommentText.length}/5000</div>
            {quickCommentError && (
              <div className="mt-1 text-xs text-red-600 dark:text-red-400">{quickCommentError}</div>
            )}
            <div className="mt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  setShowQuickComment(false)
                  setQuickCommentError('')
                }}
                className="px-3 py-1.5 text-sm text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={submitQuickComment}
                disabled={submittingQuickComment || !quickCommentText.trim()}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-sm bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Send size={14} />
                {submittingQuickComment ? 'Posting...' : 'Post'}
              </button>
            </div>
          </div>
        )}

        <div className="md:hidden fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-40 w-[min(94vw,420px)]">
          <div className="bg-white/95 dark:bg-gray-900/95 backdrop-blur border border-gray-200 dark:border-gray-700 rounded-2xl shadow-lg px-3 py-2 flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                setShowChapterList((value) => !value)
                triggerHaptic(10)
              }}
              className="px-3 py-2 text-xs font-semibold text-gray-700 dark:text-gray-200"
            >
              Chapters
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileGlossaryTab('characters')
                setShowMobileGlossary(true)
                triggerHaptic(10)
              }}
              className="px-3 py-2 text-xs font-semibold text-blue-700 dark:text-blue-300"
            >
              Glossary
            </button>
            <button
              type="button"
              onClick={() => {
                const commentsEl = document.getElementById('comments')
                commentsEl?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                triggerHaptic(10)
              }}
              className="px-3 py-2 text-xs font-semibold text-gray-700 dark:text-gray-200"
            >
              Comments
            </button>
            <button
              type="button"
              onClick={() => {
                setShowMiniMap((value) => !value)
                triggerHaptic(10)
              }}
              className="px-3 py-2 text-xs font-semibold text-gray-700 dark:text-gray-200"
            >
              Jump
            </button>
            <button
              type="button"
              onClick={() => {
                setShowReaderSettingsDrawer(true)
                triggerHaptic(10)
              }}
              className="px-3 py-2 text-xs font-semibold text-gray-700 dark:text-gray-200"
            >
              Display
            </button>
          </div>
        </div>

        {showMiniMap && (
          <div className="reader-sheet-rise md:hidden fixed bottom-20 right-3 z-[60] bg-white/95 dark:bg-gray-900/95 backdrop-blur border border-gray-200 dark:border-gray-700 rounded-xl shadow-lg p-2">
            <div className="text-[10px] text-gray-500 dark:text-gray-400 px-1 pb-1">{t('reader.chapterJump')}</div>
            <div className="flex items-center gap-1">
              {[0.25, 0.5, 0.75, 1].map((percent) => (
                <button
                  key={percent}
                  type="button"
                  onClick={() => jumpToChapterPercent(percent)}
                  className="px-2 py-1 text-[11px] rounded-md bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200"
                >
                  {Math.round(percent * 100)}%
                </button>
              ))}
            </div>
          </div>
        )}

        {swipeHint && (
          <div className="md:hidden fixed top-24 left-1/2 -translate-x-1/2 z-[70] px-3 py-2 rounded-lg bg-gray-900 text-white text-xs shadow-lg">
            {swipeHint}
          </div>
        )}

        {showMobileGlossary && (
          <div
            className="fixed inset-0 z-[75] bg-black/55 flex items-end md:items-center justify-center"
            onClick={() => {
              setShowMobileGlossary(false)
              setFocusedTerm('')
              setMobileGlossaryQuery('')
            }}
          >
            <div
              ref={glossarySheetRef}
              className="reader-sheet-rise w-full md:max-w-2xl bg-white dark:bg-gray-900 rounded-t-2xl md:rounded-2xl border border-gray-200 dark:border-gray-700 shadow-2xl max-h-[85vh] overflow-hidden"
              onClick={(event) => event.stopPropagation()}
              onTouchStart={(event) => {
                if (event.touches.length !== 1) return
                glossaryDragStartRef.current = { y: event.touches[0].clientY, t: Date.now() }
              }}
              onTouchEnd={(event) => {
                if (!glossaryDragStartRef.current || event.changedTouches.length !== 1) return
                const dy = event.changedTouches[0].clientY - glossaryDragStartRef.current.y
                const dt = Date.now() - glossaryDragStartRef.current.t
                glossaryDragStartRef.current = null
                if (dy > 72 && dt < 500) {
                  setShowMobileGlossary(false)
                  setFocusedTerm('')
                  setMobileGlossaryQuery('')
                  triggerHaptic([8, 20, 8])
                }
              }}
            >
              <div className="py-2 flex justify-center">
                <div className="w-10 h-1.5 rounded-full bg-gray-300 dark:bg-gray-600" />
              </div>
              <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-gray-900 dark:text-white">{t('reader.storyGlossary')}</h3>
                <button
                  type="button"
                  onClick={() => {
                    setShowMobileGlossary(false)
                    setFocusedTerm('')
                    setMobileGlossaryQuery('')
                  }}
                  className="px-2 py-1 text-xs text-gray-600 dark:text-gray-300"
                >
                  Close
                </button>
              </div>

              <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-700">
                <div className="grid grid-cols-2 gap-2 mb-3">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileGlossaryTab('characters')
                      triggerHaptic(8)
                    }}
                    className={`transition-colors px-3 py-2 rounded-lg text-xs font-semibold ${
                      mobileGlossaryTab === 'characters'
                        ? 'bg-blue-600 text-white'
                        : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300'
                    }`}
                  >
                    Characters ({characters.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileGlossaryTab('terms')
                      triggerHaptic(8)
                    }}
                    className={`transition-colors px-3 py-2 rounded-lg text-xs font-semibold ${
                      mobileGlossaryTab === 'terms'
                        ? 'bg-blue-600 text-white'
                        : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300'
                    }`}
                  >
                    Terms ({glossaryTerms.length})
                  </button>
                </div>

                <input
                  type="text"
                  value={mobileGlossaryQuery}
                  onChange={(event) => setMobileGlossaryQuery(event.target.value)}
                  placeholder={mobileGlossaryTab === 'characters' ? 'Search characters...' : 'Search terms...'}
                  className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                />
              </div>

              <div className="overflow-y-auto p-4 space-y-3">
                {mobileGlossaryTab === 'characters' ? (
                  filteredCharacters.length > 0 ? (
                    filteredCharacters.map((character) => (
                      <button
                        key={character.id}
                        type="button"
                        onClick={() => setSelectedCharacterProfile(character)}
                        className="w-full text-left rounded-xl border border-gray-200 dark:border-gray-700 p-3 bg-gray-50 dark:bg-gray-800"
                      >
                        <div className="text-sm font-semibold text-gray-900 dark:text-white">{character.name}</div>
                        {character.quickGlance && (
                          <div className="text-xs mt-1 text-gray-600 dark:text-gray-300 line-clamp-2">{character.quickGlance}</div>
                        )}
                        {character.aliases && character.aliases.length > 0 && (
                          <div className="text-[11px] mt-1 text-gray-500 dark:text-gray-400">aka {character.aliases.slice(0, 3).join(', ')}</div>
                        )}
                      </button>
                    ))
                  ) : (
                    <div className="text-sm text-gray-500 dark:text-gray-400">No matching characters.</div>
                  )
                ) : filteredTerms.length > 0 ? (
                  filteredTerms.map((term) => (
                    <div
                      key={term.id || term.term}
                      className={`rounded-xl border p-3 ${
                        focusedTerm && focusedTerm.toLowerCase() === term.term.toLowerCase()
                          ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                          : 'border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800'
                      }`}
                    >
                      <div className="text-sm font-semibold text-gray-900 dark:text-white">{term.term}</div>
                      <div className="text-xs mt-1 text-gray-700 dark:text-gray-300">{term.definition}</div>
                      {term.category && (
                        <div className="text-[11px] mt-2 text-gray-500 dark:text-gray-400">Category: {term.category}</div>
                      )}
                    </div>
                  ))
                ) : (
                  <div className="text-sm text-gray-500 dark:text-gray-400">No matching glossary terms.</div>
                )}
              </div>
            </div>
          </div>
        )}

        {showReaderSettingsDrawer && (
          <ChapterReaderSettings
            settings={readingSettings}
            onChange={(newSettings) => {
              setReadingSettings(newSettings)
              triggerHaptic(8)
            }}
            onClose={() => setShowReaderSettingsDrawer(false)}
          />
        )}

        {showOnboardingHint && (
          <div
            className="md:hidden fixed inset-0 z-[95] bg-black/75 flex flex-col items-center justify-center px-8 text-center"
            onClick={dismissOnboarding}
          >
            <div className="bg-white dark:bg-gray-900 rounded-2xl p-6 w-full max-w-sm shadow-2xl space-y-4">
              <h3 className="text-base font-bold text-gray-900 dark:text-white">{t('reader.readerControls')}</h3>
              <div className="space-y-3 text-left">
                <div className="flex items-center gap-3">
                  <span className="text-2xl">👈👉</span>
                  <span className="text-sm text-gray-700 dark:text-gray-300">Swipe left/right to jump between chapters</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-2xl">👆</span>
                  <span className="text-sm text-gray-700 dark:text-gray-300">Tap highlighted names to view character profiles</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-2xl">🤏</span>
                  <span className="text-sm text-gray-700 dark:text-gray-300">Pinch on a name to open the full glossary</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-2xl">⬇️</span>
                  <span className="text-sm text-gray-700 dark:text-gray-300">Swipe down on glossary to dismiss it</span>
                </div>
              </div>
              <button
                type="button"
                onClick={dismissOnboarding}
                className="w-full py-2.5 mt-2 rounded-xl bg-blue-600 text-white text-sm font-semibold"
              >
                Got it!
              </button>
            </div>
          </div>
        )}

        {selectedCharacterProfile && (
          <CharacterProfileViewModal
            character={selectedCharacterProfile as any}
            isOpen={Boolean(selectedCharacterProfile)}
            onClose={() => setSelectedCharacterProfile(null)}
          />
        )}

        {fanArtCharacterOptions.length > 0 && (
          <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
            <div className="w-full max-w-md bg-white dark:bg-gray-800 rounded-lg shadow-xl border border-gray-300 dark:border-gray-600 p-4 text-gray-900 dark:text-gray-100">
              <div className="flex items-start justify-between mb-3">
                <div>
                  <h3 className="text-base font-semibold text-gray-900 dark:text-white">{t('reader.chooseCharacter')}</h3>
                  <p className="text-sm text-gray-700 dark:text-gray-300">Select who this fan art is for.</p>
                </div>
                <button
                  onClick={() => setFanArtCharacterOptions([])}
                  className="p-1 text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200"
                >
                  ✕
                </button>
              </div>

              <div className="space-y-2">
                {fanArtCharacterOptions.map((character) => (
                  <button
                    key={character.id}
                    onClick={() => {
                      openFanArtUploadModal(character.name, character.id)
                      setFanArtCharacterOptions([])
                    }}
                    className="w-full text-left px-3 py-2 rounded border border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700"
                  >
                    <div className="font-medium text-gray-900 dark:text-white">{character.name}</div>
                    {character.aliases && character.aliases.length > 0 && (
                      <div className="text-xs text-gray-700 dark:text-gray-300">aka {character.aliases.slice(0, 3).join(', ')}</div>
                    )}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {showFanArtUploadModal && (
          <div className="fixed inset-0 z-[70] bg-black/50 flex items-center justify-center p-4">
            <div className="w-full max-w-lg bg-white dark:bg-gray-800 rounded-lg shadow-xl border border-gray-300 dark:border-gray-600 p-4 text-gray-900 dark:text-gray-100 max-h-[90vh] overflow-y-auto">
              <div className="flex items-start justify-between mb-3">
                <div>
                  <h3 className="text-base font-semibold text-gray-900 dark:text-white">{t('reader.submitFanArt')}</h3>
                  <p className="text-sm text-gray-700 dark:text-gray-300">{t('reader.submitNow')}</p>
                </div>
                <button
                  onClick={() => setShowFanArtUploadModal(false)}
                  className="p-1 text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200"
                >
                  ✕
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-sm font-medium text-gray-800 dark:text-gray-200 mb-1">{t('reader.characterName')}</label>
                  <input
                    type="text"
                    value={fanArtTargetCharacterName}
                    onChange={(event) => setFanArtTargetCharacterName(event.target.value)}
                    className="w-full px-3 py-2 text-sm text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-900 border border-gray-400 dark:border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    placeholder="Character name"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-800 dark:text-gray-200 mb-1">Fan Art Image</label>
                  <ImageUpload
                    entityType="fanart"
                    entityId={fanArtTargetCharacterId || chapterId}
                    currentImage={fanArtSubmission.imageUrl}
                    onUploadComplete={(image) => {
                      setFanArtSubmission((prev) => ({ ...prev, imageUrl: image.urls.optimized }))
                    }}
                    onUploadError={(error) => {
                      console.error('Fan art upload error:', error)
                      setFanArtSubmitError(`Image upload failed: ${error}`)
                    }}
                    hint="Any size, 1200px recommended. Max 8MB."
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-800 dark:text-gray-200 mb-1">Artist Name</label>
                  <input
                    type="text"
                    value={fanArtSubmission.artistName}
                    onChange={(event) => setFanArtSubmission((prev) => ({ ...prev, artistName: event.target.value }))}
                    className="w-full px-3 py-2 text-sm text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-900 border border-gray-400 dark:border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    placeholder="Your name or handle"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-800 dark:text-gray-200 mb-1">Artist Link (Optional)</label>
                  <input
                    type="url"
                    value={fanArtSubmission.artistLink}
                    onChange={(event) => setFanArtSubmission((prev) => ({ ...prev, artistLink: event.target.value }))}
                    className="w-full px-3 py-2 text-sm text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-900 border border-gray-400 dark:border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    placeholder="https://your-portfolio.example"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-800 dark:text-gray-200 mb-1">Notes (Optional)</label>
                  <textarea
                    rows={3}
                    value={fanArtSubmission.notes}
                    onChange={(event) => setFanArtSubmission((prev) => ({ ...prev, notes: event.target.value }))}
                    className="w-full px-3 py-2 text-sm text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-900 border border-gray-400 dark:border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    placeholder="Any context for the author"
                  />
                </div>

                {fanArtSubmitError && <div className="text-sm text-red-600 dark:text-red-400">{fanArtSubmitError}</div>}

                <div className="pt-2 flex justify-end gap-2">
                  <button
                    onClick={() => setShowFanArtUploadModal(false)}
                    className="px-3 py-1.5 text-sm text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={submitFanArt}
                    disabled={fanArtSubmitting}
                    className="px-3 py-1.5 text-sm bg-emerald-600 text-white rounded hover:bg-emerald-700 disabled:opacity-50"
                  >
                    {fanArtSubmitting ? 'Submitting...' : 'Submit Art'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  )
}
