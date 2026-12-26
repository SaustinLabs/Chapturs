'use client'

import { useState } from 'react'
import { Edit3, Send, Star, Globe } from 'lucide-react'
import { useToast } from '@/components/ui/Toast'
import { useT } from '@/components/I18nProvider'

interface TranslationPanelProps {
  blockId: string
  chapterId: string
  sentences?: Array<{
    id: string
    text: string
    order: number
  }>
  currentLanguage: string
  targetLanguage: string
  onLanguageChange?: (language: string) => void
  userId?: string
  /** Text highlighted by the toolbar action (prefills the suggestion box) */
  initialHighlightedText?: string
  /** FanTranslation id for the translation currently being read (if any) */
  translationId?: string | null
}

/**
 * Reader-side translation help panel.
 *
 * Backed by the FanTranslation pipeline (the same records the reader serves):
 *   POST /api/fan-translations/[id]/suggest  — corrections / paragraph fixes
 *   POST /api/fan-translations/[id]/rate     — 1–5 quality rating
 */
export default function TranslationPanel({
  chapterId,
  currentLanguage,
  targetLanguage,
  onLanguageChange,
  userId,
  initialHighlightedText,
  translationId
}: TranslationPanelProps) {
  const { toast } = useToast()
  const { t } = useT()
  const [suggestionText, setSuggestionText] = useState('')
  const [reason, setReason] = useState('')
  const [sending, setSending] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [rating, setRating] = useState<number | null>(null)
  const [ratingBusy, setRatingBusy] = useState(false)

  const submitSuggestion = async () => {
    if (!userId) {
      toast.warning(t('extra.signInToSuggest'))
      return
    }
    if (!translationId) return
    if (!suggestionText.trim()) return
    setSending(true)
    try {
      const res = await fetch(`/api/fan-translations/${translationId}/suggest`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          suggestedText: suggestionText.trim(),
          reason: reason.trim() || undefined,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (res.ok) {
        setSubmitted(true)
        setSuggestionText('')
        setReason('')
        toast.success(t('extra.suggestionThanks'))
      } else {
        toast.error(data.error || t('translation.failed'))
      }
    } catch {
      toast.error(t('translation.failed'))
    } finally {
      setSending(false)
    }
  }

  const submitRating = async (value: number) => {
    if (!userId) {
      toast.warning(t('extra.signInToRate'))
      return
    }
    if (!translationId) return
    setRatingBusy(true)
    try {
      const res = await fetch(`/api/fan-translations/${translationId}/rate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rating: value }),
      })
      const data = await res.json().catch(() => ({}))
      if (res.ok) {
        setRating(value)
        toast.success(t('extra.ratingThanks'))
      } else {
        toast.error(data.error || t('extra.ratingFailed'))
      }
    } catch {
      toast.error(t('extra.ratingFailed'))
    } finally {
      setRatingBusy(false)
    }
  }

  return (
    <div className="h-full flex flex-col bg-white dark:bg-gray-900">
      <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Edit3 size={18} className="text-blue-600 dark:text-blue-400" />
          <h3 className="font-semibold text-gray-900 dark:text-gray-100">{t('extra.suggestCorrection')}</h3>
        </div>
        <button
          onClick={() => onLanguageChange?.(targetLanguage)}
          className="text-xs px-2 py-1 bg-blue-50 text-blue-600 rounded hover:bg-blue-100 dark:bg-blue-900/30 dark:text-blue-400 flex items-center gap-1"
          title={t('extra.currentReadingLanguage')}
        >
          <Globe size={12} />
          {targetLanguage.toUpperCase()}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {!userId ? (
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {t('extra.signInToSuggestOrRate')}
          </p>
        ) : !translationId ? (
          <div className="text-sm text-gray-600 dark:text-gray-300 space-y-2">
            <p>
              {t('extra.readingOriginalHint', { lang: currentLanguage.toUpperCase() })}
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {t('extra.translateYourselfHint')}
            </p>
          </div>
        ) : (
          <>
            {initialHighlightedText && (
              <div className="text-xs text-gray-600 dark:text-gray-300 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-3">
                <span className="block text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-1 dark:text-gray-400">
                  {t('extra.selectedPassage')}
                </span>
                “{initialHighlightedText}”
              </div>
            )}

            {submitted ? (
              <div className="text-sm bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 text-green-800 dark:text-green-300 rounded-lg p-4">
                {t('extra.suggestionReviewThanks')}
              </div>
            ) : (
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  {t('extra.improvedTranslation')}
                </label>
                <textarea
                  value={suggestionText}
                  onChange={(e) => setSuggestionText(e.target.value)}
                  placeholder={t('extra.correctedTranslationPlaceholder')}
                  rows={5}
                  className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100"
                />
                <input
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder={t('extra.reasonPlaceholder')}
                  className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100"
                />
                <button
                  onClick={submitSuggestion}
                  disabled={sending || !suggestionText.trim()}
                  className="w-full px-4 py-2 text-sm font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-40 flex items-center justify-center gap-2"
                >
                  <Send size={14} />
                  {sending ? t('reader.submitting') : t('extra.submitSuggestion')}
                </button>
              </div>
            )}

            <div className="pt-2 border-t border-gray-200 dark:border-gray-700">
              <div className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">
                {t('extra.rateTranslation')}
              </div>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    onClick={() => submitRating(n)}
                    disabled={ratingBusy}
                    className={`p-1 rounded transition ${
                      (rating ?? 0) >= n ? 'text-amber-500' : 'text-gray-300 dark:text-gray-600 hover:text-amber-400'
                    }`}
                    title={n > 1 ? t('extra.starN', { n }) : t('extra.starOne')}
                  >
                    <Star size={20} fill="currentColor" />
                  </button>
                ))}
                {rating !== null && (
                  <span className="ml-2 text-xs text-gray-500 dark:text-gray-400">{t('extra.yourRating', { n: rating })}</span>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
