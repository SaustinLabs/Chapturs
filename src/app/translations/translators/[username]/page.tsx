import Link from 'next/link'
import { notFound } from 'next/navigation'
import AppLayout from '@/components/AppLayout'
import { getTranslatorDetail } from '@/lib/translators'

export const dynamic = 'force-dynamic'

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

export default async function TranslatorProfilePage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params
  const detail = await getTranslatorDetail(decodeURIComponent(username))
  if (!detail) notFound()

  const { translator, translations } = detail

  return (
    <AppLayout>
      <div className="max-w-4xl mx-auto p-4 sm:p-6">
        <Link href="/translations/translators" className="text-sm text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 dark:text-gray-400 dark:text-gray-300">
          ← All translators
        </Link>

        <div className="mt-4 mb-8 flex flex-col sm:flex-row sm:items-center gap-5">
          {translator.avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={translator.avatar} alt="" className="w-20 h-20 rounded-full object-cover" />
          ) : (
            <div className="w-20 h-20 rounded-full bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-300 flex items-center justify-center font-black text-3xl">
              {(translator.displayName || translator.username || '?').slice(0, 1).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white">{translator.displayName || translator.username}</h1>
              <span className={`text-[11px] uppercase tracking-wide font-bold px-2 py-0.5 rounded ${TRUST_STYLES[translator.trustLevel] || TRUST_STYLES.community}`}>
                {translator.trustLevel}
              </span>
            </div>
            <p className="text-sm text-gray-500 dark:text-gray-400">@{translator.username}</p>
            {translator.bio && <p className="text-sm text-gray-600 dark:text-gray-300 mt-2 max-w-xl">{translator.bio}</p>}
            <div className="flex flex-wrap gap-1.5 mt-3">
              {translator.badges.map(b => (
                <span key={b} className="text-[11px] bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 px-2 py-0.5 rounded-full">
                  {BADGE_LABELS[b] || b}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-10">
          <div className="p-4 rounded-2xl bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700">
            <div className="text-2xl font-black text-gray-900 dark:text-white">{translator.translationCount}</div>
            <div className="text-xs text-gray-500 uppercase tracking-wide dark:text-gray-400">Translations</div>
          </div>
          <div className="p-4 rounded-2xl bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700">
            <div className="text-2xl font-black text-gray-900 dark:text-white">{translator.averageQuality ? translator.averageQuality.toFixed(1) : '—'}</div>
            <div className="text-xs text-gray-500 uppercase tracking-wide dark:text-gray-400">Avg quality</div>
          </div>
          <div className="p-4 rounded-2xl bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700">
            <div className="text-2xl font-black text-gray-900 dark:text-white">{translator.ratingCount}</div>
            <div className="text-xs text-gray-500 uppercase tracking-wide dark:text-gray-400">Ratings</div>
          </div>
          <div className="p-4 rounded-2xl bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700">
            <div className="text-sm font-black text-gray-900 dark:text-white uppercase">{translator.languages.join(' · ')}</div>
            <div className="text-xs text-gray-500 uppercase tracking-wide dark:text-gray-400">Languages</div>
          </div>
        </div>

        <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-4">Translations</h2>
        <div className="grid gap-3">
          {translations.map(t => (
            <Link
              key={t.id}
              href={`/story/${t.workId}/chapter/${t.chapterId}?lang=${encodeURIComponent(t.languageCode)}`}
              className="group flex items-center justify-between gap-4 p-4 bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 hover:shadow-md transition"
            >
              <div className="min-w-0">
                <div className="font-semibold text-gray-900 dark:text-white group-hover:text-blue-600 transition-colors truncate">
                  {t.translatedTitle || t.chapterTitle || `Chapter ${t.chapterNumber || ''}`}
                </div>
                <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 truncate">{t.workTitle}</div>
              </div>
              <div className="flex items-center gap-3 flex-shrink-0">
                {t.ratingCount > 0 && (
                  <span className="text-xs text-gray-500 dark:text-gray-400">★ {t.qualityOverall.toFixed(1)} ({t.ratingCount})</span>
                )}
                <span className="text-xs font-bold uppercase bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-300 px-2 py-1 rounded-lg">
                  {t.languageCode}
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </AppLayout>
  )
}
