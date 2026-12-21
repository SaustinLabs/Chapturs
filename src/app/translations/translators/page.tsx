'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import AppLayout from '@/components/AppLayout'
import { LanguageIcon } from '@heroicons/react/24/outline'

interface Translator {
  userId: string
  username: string
  displayName: string | null
  avatar: string | null
  languages: string[]
  translationCount: number
  averageQuality: number
  ratingCount: number
  trustLevel: string
  badges: string[]
}

const TRUST_STYLES: Record<string, string> = {
  official: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300',
  expert: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300',
  trusted: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300',
  community: 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300',
}

const BADGE_LABELS: Record<string, string> = {
  'first-translation': '🌱 First translation',
  prolific: '📚 Prolific',
  polyglot: '🌍 Polyglot',
  'top-rated': '⭐ Top rated',
}

export default function TranslatorsPage() {
  const [translators, setTranslators] = useState<Translator[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetch('/api/translators?limit=100')
      .then(async res => {
        if (!res.ok) throw new Error('failed')
        const data = await res.json()
        setTranslators(data.translators || [])
      })
      .catch(() => setError('Could not load the translator leaderboard right now.'))
      .finally(() => setLoading(false))
  }, [])

  return (
    <AppLayout>
      <div className="max-w-5xl mx-auto p-4 sm:p-6">
        <div className="mb-8">
          <Link href="/translations" className="text-sm text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 dark:text-gray-400 dark:text-gray-300">← Translation Hub</Link>
          <h1 className="text-3xl sm:text-4xl font-black text-gray-900 dark:text-white mt-2 mb-2">Translators</h1>
          <p className="text-gray-500 dark:text-gray-400">The readers bringing stories to every language.</p>
        </div>

        {loading ? (
          <div className="flex justify-center py-20">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
          </div>
        ) : error ? (
          <div className="text-center py-16 bg-red-50 dark:bg-red-900/20 rounded-3xl border-2 border-red-200 dark:border-red-800">
            <p className="text-red-600 dark:text-red-400">{error}</p>
          </div>
        ) : translators.length === 0 ? (
          <div className="text-center py-20 bg-gray-50 dark:bg-gray-800/50 rounded-3xl border-2 border-dashed border-gray-200 dark:border-gray-700">
            <LanguageIcon className="w-14 h-14 mx-auto text-gray-500 mb-4 dark:text-gray-400" />
            <h3 className="text-xl font-bold text-gray-900 dark:text-white">No translators yet</h3>
            <p className="text-gray-500 dark:text-gray-400 mt-2">Be the first — submit a translation from the Translation Hub.</p>
          </div>
        ) : (
          <div className="grid gap-4">
            {translators.map((t, i) => (
              <Link
                key={t.userId}
                href={`/translations/translators/${t.username}`}
                className="group flex items-center gap-4 p-4 sm:p-5 bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 hover:shadow-lg transition"
              >
                <div className="w-8 text-center font-black text-gray-300 dark:text-gray-600">{i + 1}</div>
                {t.avatar ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={t.avatar} alt="" className="w-12 h-12 rounded-full object-cover" />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-300 flex items-center justify-center font-black">
                    {(t.displayName || t.username || '?').slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-gray-900 dark:text-white group-hover:text-blue-600 transition-colors truncate">
                      {t.displayName || t.username}
                    </span>
                    <span className={`text-[11px] uppercase tracking-wide font-bold px-2 py-0.5 rounded ${TRUST_STYLES[t.trustLevel] || TRUST_STYLES.community}`}>
                      {t.trustLevel}
                    </span>
                  </div>
                  <div className="text-xs text-gray-500 dark:text-gray-400 mt-1 flex flex-wrap gap-x-3 gap-y-1">
                    <span>@{t.username}</span>
                    <span>{t.translationCount} translation{t.translationCount === 1 ? '' : 's'}</span>
                    {t.ratingCount > 0 && <span>★ {t.averageQuality.toFixed(1)}</span>}
                    <span className="uppercase">{t.languages.join(' · ')}</span>
                  </div>
                  {t.badges.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {t.badges.map(b => (
                        <span key={b} className="text-[11px] bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 px-2 py-0.5 rounded-full">
                          {BADGE_LABELS[b] || b}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  )
}
