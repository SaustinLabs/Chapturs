'use client'

import { useState } from 'react'
import { useSession } from 'next-auth/react'
import { Globe, Send } from 'lucide-react'
import { useT } from '@/components/I18nProvider'

interface ChapterTranslationBannerProps {
  targetLanguage: string
  detectedLanguage: string
  translationId: string | null
  translationRating: number | null
  onRevertToOriginal: () => void
  onSuggestionSubmit: (text: string) => Promise<void>
}

export default function ChapterTranslationBanner({
  targetLanguage,
  detectedLanguage,
  translationId,
  translationRating,
  onRevertToOriginal,
  onSuggestionSubmit,
}: ChapterTranslationBannerProps) {
  const { t, locale } = useT()
  const { data: session } = useSession()
  const [showSuggestForm, setShowSuggestForm] = useState(false)
  const [suggestText, setSuggestText] = useState('')
  const [suggestError, setSuggestError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [suggestionThanks, setSuggestionThanks] = useState(false)
  // Optimistic local rating so the stars light up immediately on click
  const [myRating, setMyRating] = useState<number | null>(translationRating)

  if (targetLanguage === 'en') return null

  const languageName = (() => {
    try {
      return new Intl.DisplayNames([locale], { type: 'language' }).of(targetLanguage) ?? targetLanguage.toUpperCase()
    } catch {
      return targetLanguage.toUpperCase()
    }
  })()

  const fromLanguageName = (() => {
    try {
      return new Intl.DisplayNames([locale], { type: 'language' }).of(detectedLanguage || 'en') ?? 'English'
    } catch {
      return 'English'
    }
  })()

  const handleSubmit = async () => {
    if (!session?.user?.id) {
      setSuggestError(t('translation.signIn'))
      return
    }
    if (!suggestText.trim()) {
      setSuggestError(t('translation.enterSuggestion'))
      return
    }
    setSubmitting(true)
    setSuggestError('')
    try {
      await onSuggestionSubmit(suggestText.trim())
      setSuggestText('')
      setShowSuggestForm(false)
      setSuggestionThanks(true)
      setTimeout(() => setSuggestionThanks(false), 5000)
    } catch {
      setSuggestError(t('translation.failed'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mt-4 space-y-2">
      {/* Info + show original */}
      <div className="flex items-center justify-center gap-3 text-xs text-gray-500 dark:text-gray-400">
        <span>
          🌐 {t('translation.translatedFromTo', { from: fromLanguageName, to: languageName })}
        </span>
        <button
          onClick={onRevertToOriginal}
          className="underline underline-offset-2 hover:text-gray-900 dark:hover:text-white transition-colors dark:text-gray-100"
        >
          {t('translation.showOriginal')}
        </button>
      </div>

      {/* Rating + suggestion row */}
      {translationId && (
        <div className="flex items-center justify-center gap-3">
          {/* Star rating */}
          <div className="flex items-center gap-0.5">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                onClick={async () => {
                  if (!session?.user?.id) return
                  const prev = myRating
                  setMyRating(star)
                  try {
                    const res = await fetch(`/api/fan-translations/${translationId}/rate`, {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ rating: star }),
                    })
                    if (!res.ok) setMyRating(prev)
                  } catch {
                    setMyRating(prev)
                  }
                }}
                aria-label={`Rate ${star} star${star > 1 ? 's' : ''}`}
                title={`Rate ${star} star${star > 1 ? 's' : ''}`}
                className={`text-sm ${
                  myRating && star <= myRating
                    ? 'text-yellow-500'
                    : 'text-gray-300 dark:text-gray-600'
                } hover:text-yellow-400 transition-colors`}
              >
                ★
              </button>
            ))}
          </div>

          <button
            onClick={() => setShowSuggestForm(!showSuggestForm)}
            className="text-xs text-blue-500 hover:text-blue-600 underline underline-offset-2 dark:text-blue-400"
          >
            <Send className="w-3 h-3 inline mr-1" />
            {t('translation.suggest')}
          </button>
        </div>
      )}

      {suggestionThanks && !showSuggestForm && (
        <p className="text-xs text-green-600 dark:text-green-400 text-center">
          {t('translation.thanks')}
        </p>
      )}

      {/* Suggestion form */}
      {showSuggestForm && (
        <div className="max-w-md mx-auto">
          <textarea
            value={suggestText}
            onChange={(e) => setSuggestText(e.target.value)}
            placeholder={t('translation.suggestPlaceholder')}
            rows={3}
            className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-600 rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
          />
          {suggestError && (
            <p className="text-xs text-red-500 mt-1">{suggestError}</p>
          )}
          {suggestionThanks && (
            <p className="text-xs text-green-600 dark:text-green-400 mt-1">
              {t('translation.thanks')}
            </p>
          )}
          <div className="flex justify-end gap-2 mt-2">
            <button
              onClick={() => setShowSuggestForm(false)}
              className="px-3 py-1 text-xs text-gray-500 hover:text-gray-700 dark:text-gray-300"
            >
              {t('translation.cancel')}
            </button>
            <button
              onClick={handleSubmit}
              disabled={submitting}
              className="px-3 py-1 text-xs bg-blue-500 text-white rounded hover:bg-blue-600 disabled:opacity-50"
            >
              {submitting ? t('translation.sending') : t('translation.submit')}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
