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

export function isNoShellRoute(pathname: string) {
  return NO_SHELL_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + '/'))
}

interface AppShellProps {
  children: React.ReactNode
}

export default function AppShell({ children }: AppShellProps) {
  const pathname = usePathname() || ''
  const { t } = useT()
  const noShell = isNoShellRoute(pathname)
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
                <a href="/about" className="hover:text-blue-400 transition-colors">{t('footer.about')}</a>
                <a href="/contests" className="hover:text-blue-400 transition-colors">{t('footer.contests')}</a>
                <a href="/legal/privacy" className="hover:text-blue-400 transition-colors">{t('footer.privacy')}</a>
                <a href="/legal/terms" className="hover:text-blue-400 transition-colors">{t('footer.terms')}</a>
                <a href="/legal/creator-agreement" className="hover:text-blue-400 transition-colors">{t('footer.creatorAgreement')}</a>
                <a href="/about/roadmap" className="hover:text-blue-400 transition-colors">{t('footer.roadmap')}</a>
                <LocaleSwitcher />
              </div>
            </div>
          </footer>
        </div>
      </div>
    </HubContext.Provider>
  )
}
