'use client'

import { useState, createContext, useContext } from 'react'
import { usePathname } from 'next/navigation'
import Sidebar from './Sidebar'
import LocaleSwitcher from './LocaleSwitcher'
import { useT } from './I18nProvider'

interface HubContextType {
  currentHub: 'reader' | 'creator' | 'contributor'
  setCurrentHub: (hub: 'reader' | 'creator' | 'contributor') => void
}

const HubContext = createContext<HubContextType | undefined>(undefined)

export const useHub = () => {
  const context = useContext(HubContext)
  if (context === undefined) {
    throw new Error('useHub must be used within a HubProvider')
  }
  return context
}

// Routes that render without the app chrome (marketing/legal/auth/standalone pages).
const NO_SHELL_PREFIXES = [
  '/about',
  '/legal',
  '/privacy',
  '/terms',
  '/contact',
  '/auth',
  '/onboarding',
  '/join',
  '/worlds',
  '/founding-creators',
  '/test-upload',
  '/test',
  '/creator/living-world',
  '/admin-verify',
]

// Locale-prefixed URLs (/es/worlds) reach the client with the prefix still on
// usePathname() while the server rendered the rewritten path (/worlds). Strip
// it before route checks so SSR and hydration agree (prevents React #418).
const LOCALE_PREFIX_RE = /^\/(es|pt|fr|de|ja|zh)(?=\/|$)/

export function stripLocalePrefix(pathname: string) {
  const stripped = pathname.replace(LOCALE_PREFIX_RE, '')
  return stripped || '/'
}

export function isNoShellRoute(pathname: string) {
  const p = stripLocalePrefix(pathname)
  return NO_SHELL_PREFIXES.some((prefix) => p === prefix || p.startsWith(prefix + '/'))
}

interface AppShellProps {
  children: React.ReactNode
}

export default function AppShell({ children }: AppShellProps) {
  const rawPathname = usePathname() || ''
  const pathname = stripLocalePrefix(rawPathname)
  const { t } = useT()
  const noShell = isNoShellRoute(rawPathname)
  // Dark mode is applied globally via className="dark" on <html> in layout.tsx
  const currentHub: 'reader' | 'creator' | 'contributor' = pathname.startsWith('/contributor')
    ? 'contributor'
    : pathname.startsWith('/creator')
      ? 'creator'
      : 'reader'
  const [isCollapsed, setIsCollapsed] = useState(false)

  // Stub kept for HubContext consumers
  const setCurrentHub = (_hub: 'reader' | 'creator' | 'contributor') => {}

  if (noShell) {
    return <HubContext.Provider value={{ currentHub, setCurrentHub }}>{children}</HubContext.Provider>
  }

  return (
    <HubContext.Provider value={{ currentHub, setCurrentHub }}>
      <div className="min-h-screen bg-gray-950">
        <Sidebar
          currentHub={currentHub}
          onHubChange={() => {}}
          isCollapsed={isCollapsed}
          onToggleCollapsed={() => setIsCollapsed(c => !c)}
        />
        
        {/* Main Content */}
        <div className="md:ml-64 min-h-screen flex flex-col">
          <main className={`flex-1 ${pathname.includes('/editor') ? '' : 'p-3 pb-24 sm:p-4 sm:pb-24 md:p-6 md:pb-6'}`}>
            {children}
          </main>
          
          {/* Footer */}
          <footer className="border-t border-gray-800/60 bg-gray-900/80 py-4 px-6">
            <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-gray-500 dark:text-gray-400">
              <div className="flex items-center gap-3">
                <span className="font-semibold text-gray-200">Chapturs</span>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <a href="/features" className="hover:text-blue-400 transition-colors">{t('footer.features')}</a>
                <a href="/classics" className="hover:text-blue-400 transition-colors">{t('footer.classics')}</a>
                <a href="/about" className="hover:text-blue-400 transition-colors">{t('footer.about')}</a>
                <a href="/contests" className="hover:text-blue-400 transition-colors">{t('footer.contests')}</a>
                <a href="/legal/privacy" className="hover:text-blue-400 transition-colors">{t('footer.privacy')}</a>
                <a href="/legal/terms" className="hover:text-blue-400 transition-colors">{t('footer.terms')}</a>
                <a href="/legal/creator-agreement" className="hover:text-blue-400 transition-colors">{t('footer.creatorAgreement')}</a>
                <a href="/about/roadmap" className="hover:text-blue-400 transition-colors">{t('footer.roadmap')}</a>
                <LocaleSwitcher />
                <a
                  href="https://x.com/chapturs_dev"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-blue-400 transition-colors flex items-center gap-1"
                  aria-label="Follow Chapturs on X"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.746l7.73-8.835L1.254 2.25H8.08l4.253 5.622zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                  </svg>
                  <span>@chapturs_dev</span>
                </a>
              </div>
            </div>
          </footer>
        </div>
      </div>
    </HubContext.Provider>
  )
}
