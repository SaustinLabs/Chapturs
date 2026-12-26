import { auth } from '@/auth'
import AppLayout from '@/components/AppLayout'
import HomeHero from '@/components/HomeHero'
import HomeWelcome from '@/components/HomeWelcome'
import NewAndPromisingSection from '@/components/NewAndPromisingSection'
import InfiniteFeed from '@/components/InfiniteFeed'
import ClassicsShelf from '@/components/ClassicsShelf'
import ErrorBoundary from '@/components/ErrorBoundary'
import { getServerT } from '@/lib/i18n-server'
import Link from 'next/link'

export default async function Home() {
  const t = await getServerT()
  const session = await auth()
  const isAuthenticated = !!session?.user
  const userName =
    (session?.user as { displayName?: string; name?: string })?.displayName ||
    (session?.user as { name?: string })?.name ||
    'Reader'

  return (
    <AppLayout>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Mobile brand header — scrolls with page content, hidden on desktop */}
        <div className="md:hidden flex items-center mb-5 pt-1">
          <a href="/">
            <img src="/TransparentChaptursPill.png" alt="Chapturs" className="h-10 w-auto" />
          </a>
        </div>

        {isAuthenticated ? (
          <HomeWelcome userName={userName} />
        ) : (
          <HomeHero />
        )}

        {/* Living Worlds promo strip */}
        <Link
          href="/worlds"
          className="group mt-6 mb-2 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-6 rounded-xl border border-indigo-800 bg-gradient-to-r from-indigo-950 via-gray-900 to-gray-900 px-5 py-4 hover:border-indigo-500 transition-colors"
        >
          <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-indigo-300 shrink-0">
            <span aria-hidden>🌍</span> {t('wv.badge')}
          </span>
          <span className="text-sm text-gray-200 leading-relaxed flex-1">
            {t('wv.featureLivingDesc')}
          </span>
          <span className="text-sm font-medium text-indigo-300 group-hover:text-indigo-200 shrink-0">
            {t('wv.browseWorlds')} →
          </span>
        </Link>

        {/* New & Promising — horizontal scroll strip of recent works */}
        <NewAndPromisingSection />

        {/* Infinite Feed — client component, hydrates after server render */}
        <ErrorBoundary name="Feed">
          <InfiniteFeed hubMode="reader" />
        </ErrorBoundary>

        {/* Classics shelf — separate row of public-domain classics (demoted out
            of the main feed but kept on the page so a small catalog still feels full) */}
        <ErrorBoundary name="ClassicsShelf">
          <ClassicsShelf />
        </ErrorBoundary>
      </div>
    </AppLayout>
  )
}
