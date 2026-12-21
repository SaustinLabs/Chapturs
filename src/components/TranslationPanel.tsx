'use client'

import { useState } from 'react'
import { Edit3, Send, Star, Globe } from 'lucide-react'
import { useToast } from '@/components/ui/Toast'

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
  const [suggestionText, setSuggestionText] = useState('')
  const [reason, setReason] = useState('')
  const [sending, setSending] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [rating, setRating] = useState<number | null>(null)
  const [ratingBusy, setRatingBusy] = useState(false)

  const submitSuggestion = async () => {
    if (!userId) {
      toast.warning('Please sign in to submit suggestions')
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
        toast.success('Suggestion submitted — thank you!')
      } else {
        toast.error(data.error || 'Failed to submit suggestion')
      }
    } catch {
      toast.error('Failed to submit suggestion')
    } finally {
      setSending(false)
    }
  }

  const submitRating = async (value: number) => {
    if (!userId) {
      toast.warning('Please sign in to rate translations')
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
        toast.success('Thanks for rating this translation!')
      } else {
        toast.error(data.error || 'Failed to save rating')
      }
    } catch {
      toast.error('Failed to save rating')
    } finally {
      setRatingBusy(false)
    }
  }

  return (
    <div className="h-full flex flex-col bg-white dark:bg-gray-900">
      <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Edit3 size={18} className="text-blue-600 dark:text-blue-400" />
          <h3 className="font-semibold text-gray-900 dark:text-gray-100">Suggest a translation correction</h3>
        </div>
        <button
          onClick={() => onLanguageChange?.(targetLanguage)}
          className="text-xs px-2 py-1 bg-blue-50 text-blue-600 rounded hover:bg-blue-100 dark:bg-blue-900/30 dark:text-blue-400 flex items-center gap-1"
          title="Current reading language"
        >
          <Globe size={12} />
          {targetLanguage.toUpperCase()}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {!userId ? (
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Sign in to suggest corrections or rate translations.
          </p>
        ) : !translationId ? (
          <div className="text-sm text-gray-600 dark:text-gray-300 space-y-2">
            <p>
              You are reading the original ({currentLanguage.toUpperCase()}). Pick a language with the globe
              button at the top of the chapter to read a translation — then you can suggest corrections and
              rate it here.
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Want to translate this chapter yourself? Use “Submit full chapter” above.
            </p>
          </div>
        ) : (
          <>
            {initialHighlightedText && (
              <div className="text-xs text-gray-600 dark:text-gray-300 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-3">
                <span className="block text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-1 dark:text-gray-400">
                  Selected passage
                </span>
                “{initialHighlightedText}”
              </div>
            )}

            {submitted ? (
              <div className="text-sm bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 text-green-800 dark:text-green-300 rounded-lg p-4">
                Your suggestion was submitted for review. Thanks for helping improve this translation!
              </div>
            ) : (
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Improved translation
                </label>
                <textarea
                  value={suggestionText}
                  onChange={(e) => setSuggestionText(e.target.value)}
                  placeholder="Type the corrected translation for this passage…"
                  rows={5}
                  className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100"
                />
                <input
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Reason (optional) — e.g. more natural phrasing"
                  className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100"
                />
                <button
                  onClick={submitSuggestion}
                  disabled={sending || !suggestionText.trim()}
                  className="w-full px-4 py-2 text-sm font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-40 flex items-center justify-center gap-2"
                >
                  <Send size={14} />
                  {sending ? 'Submitting…' : 'Submit suggestion'}
                </button>
              </div>
            )}

            <div className="pt-2 border-t border-gray-200 dark:border-gray-700">
              <div className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">
                Rate this translation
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
                    title={`${n} star${n > 1 ? 's' : ''}`}
                  >
                    <Star size={20} fill="currentColor" />
                  </button>
                ))}
                {rating !== null && (
                  <span className="ml-2 text-xs text-gray-500 dark:text-gray-400">Your rating: {rating}/5</span>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
