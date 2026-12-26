'use client'

import { useState, useEffect } from 'react'
import AppLayout from '@/components/AppLayout'
import { LanguageIcon, CheckBadgeIcon, ClockIcon, ArrowRightIcon } from '@heroicons/react/24/outline'
import { useT } from '@/components/I18nProvider'

interface Translation {
  id: string
  language: string
  isReviewed: boolean
  machineGenerated: boolean
  updatedAt: string
  section: {
    title: string
    work: { title: string }
  }
}

export default function TranslationHub() {
  const { t } = useT()
  const [translations, setTranslations] = useState<Translation[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('pending')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const fetchTranslations = async () => {
      try {
        setLoading(true)
        setError(null)
        const res = await fetch(`/api/translations?status=${filter}`)
        if (res.ok) {
          const data = await res.json()
          setTranslations(data.data.translations)
        } else {
          setError(t('pages.translations.errGeneric'))
        }
      } catch (e) {
        console.error('Failed to load translations')
        setError(t('pages.translations.errNetwork'))
      } finally {
        setLoading(false)
      }
    }
    fetchTranslations()
  }, [filter])

  return (
    <AppLayout>
      <div className="max-w-6xl mx-auto p-4 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:justify-between sm:items-end mb-8 sm:mb-12">
          <div>
            <h1 className="text-3xl sm:text-4xl font-black text-gray-900 dark:text-white mb-2">{t('pages.translations.title')}</h1>
            <p className="text-gray-500 dark:text-gray-400">{t('pages.translations.sub')}</p>
            <a href="/translations/translators" className="inline-block mt-2 text-sm font-semibold text-blue-600 dark:text-blue-400 hover:underline">
              {t('pages.translations.leaderboard')}
            </a>
          </div>
          <div className="flex w-fit bg-gray-100 dark:bg-gray-800 p-1 rounded-2xl">
            <button
              onClick={() => setFilter('pending')}
              className={`px-4 sm:px-6 py-2 rounded-xl text-sm font-bold transition whitespace-nowrap ${filter === 'pending' ? 'bg-white dark:bg-gray-700 shadow-sm text-blue-600 dark:text-blue-400' : 'text-gray-500 dark:text-gray-300'}`}
            >
              {t('pages.translations.needsReview')}
            </button>
            <button
              onClick={() => setFilter('reviewed')}
              className={`px-4 sm:px-6 py-2 rounded-xl text-sm font-bold transition whitespace-nowrap ${filter === 'reviewed' ? 'bg-white dark:bg-gray-700 shadow-sm text-green-600 dark:text-green-400' : 'text-gray-500 dark:text-gray-300'}`}
            >
              {t('pages.translations.completed')}
            </button>
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-20">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
          </div>
        ) : error ? (
          <div className="text-center py-20 bg-red-50 dark:bg-red-900/20 rounded-3xl border-2 border-red-200 dark:border-red-800">
            <h3 className="text-xl font-bold text-red-700 dark:text-red-300">{t('pages.translations.wentWrong')}</h3>
            <p className="text-red-600 dark:text-red-400 mt-2">{error}</p>
          </div>
        ) : translations.length === 0 ? (
          <div className="text-center py-20 bg-gray-50 dark:bg-gray-800/50 rounded-3xl border-2 border-dashed border-gray-200 dark:border-gray-700">
            <LanguageIcon className="w-16 h-16 mx-auto text-gray-500 mb-4 dark:text-gray-400" />
            <h3 className="text-xl font-bold text-gray-900 dark:text-white">{t('pages.translations.allCaughtUp')}</h3>
            <p className="text-gray-500 dark:text-gray-400 mt-2">{t('pages.translations.nonePending')}</p>
          </div>
        ) : (
          <div className="grid gap-6">
            {translations.map(tr => (
              <div key={tr.id} className="group bg-white dark:bg-gray-800 p-4 sm:p-6 rounded-3xl border border-gray-100 dark:border-gray-700 hover:shadow-xl transition-all duration-300 flex items-center justify-between gap-3">
                <div className="flex items-center space-x-3 sm:space-x-6 min-w-0">
                  <div className="w-12 h-12 sm:w-16 sm:h-16 flex-shrink-0 bg-blue-50 dark:bg-blue-900/30 rounded-2xl flex items-center justify-center text-blue-600 dark:text-blue-400 font-black text-xl uppercase">
                    {tr.language}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-base sm:text-lg font-black text-gray-900 dark:text-white group-hover:text-blue-600 transition-colors break-words">{tr.section.title}</h3>
                    <p className="text-sm text-gray-500 font-bold uppercase tracking-widest break-words dark:text-gray-400">{tr.section.work.title}</p>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-xs text-gray-500 dark:text-gray-400">
                      <span className="flex items-center gap-1">
                        <ClockIcon className="w-3.5 h-3.5" />
                        {t('pages.translations.updated', { date: new Date(tr.updatedAt).toLocaleDateString() })}
                      </span>
                      {tr.machineGenerated && (
                        <span className="bg-purple-50 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400 px-2 py-0.5 rounded-md font-bold uppercase tracking-tighter">{t('pages.translations.aiGenerated')}</span>
                      )}
                    </div>
                  </div>
                </div>
                <a
                  href={`/translations/review/${tr.id}`}
                  className="flex-shrink-0 bg-gray-900 dark:bg-white text-white dark:text-gray-900 p-3 sm:p-4 rounded-2xl hover:scale-110 transition active:scale-95 shadow-lg"
                >
                  <ArrowRightIcon className="w-6 h-6" />
                </a>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  )
}
