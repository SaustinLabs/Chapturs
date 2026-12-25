'use client'

import { useState, useEffect } from 'react'
import { useSession, signIn, signOut } from 'next-auth/react'
import { usePathname, useRouter } from 'next/navigation'
import { useT } from '@/components/I18nProvider'
import Link from 'next/link'
import {
  BookOpenIcon,
  HomeIcon,
  MagnifyingGlassIcon,
  PencilIcon,
  ChartBarIcon,
  CogIcon,
  ArrowRightOnRectangleIcon,
  ArrowLeftOnRectangleIcon,
  BookmarkIcon,
  DocumentTextIcon,
  PhotoIcon,
  CurrencyDollarIcon,
  SparklesIcon,
  BellIcon,
  FireIcon,
  ChevronDoubleLeftIcon,
  ChevronDoubleRightIcon,
  CheckBadgeIcon,
} from '@heroicons/react/24/outline'
import { BellAlertIcon } from '@heroicons/react/24/solid'
import NotificationBell from './NotificationBell'

interface SidebarProps {
  currentHub: 'reader' | 'creator' | 'contributor'
  onHubChange: (hub: 'reader' | 'creator' | 'contributor') => void
  isCollapsed: boolean
  onToggleCollapsed: () => void
}

export default function Sidebar({ currentHub, onHubChange, isCollapsed, onToggleCollapsed }: SidebarProps) {
  const { t } = useT()
  const [username, setUsername] = useState<string | null>(null)
  const [isContributor, setIsContributor] = useState(false)
  const [mobileUnreadCount, setMobileUnreadCount] = useState(0)
  const { data: session, status } = useSession()
  const pathname = usePathname()
  const router = useRouter()

  // Fetch unread count for mobile bell badge
  useEffect(() => {
    if (status !== 'authenticated') return
    const fetchCount = () => {
      fetch('/api/notifications')
        .then(r => r.json())
        .then(d => setMobileUnreadCount(d.unreadCount ?? 0))
        .catch(() => {})
    }
    fetchCount()
    const interval = setInterval(fetchCount, 60_000)
    return () => clearInterval(interval)
  }, [status])

  // Fetch username when session is available
  useEffect(() => {
    if (session?.user?.id) {
      fetch('/api/user/profile')
        .then(res => res.json())
        .then(data => {
          setUsername(data.username)
          setIsContributor(Boolean(data.isContributor))
        })
        .catch(err => console.error('Failed to fetch user profile:', err))
    }
  }, [session?.user?.id])

  const handleSignOut = async () => {
    await signOut({ callbackUrl: '/' })
  }

  const handleSignIn = () => {
    signIn('google', { callbackUrl: '/' })
  }

  const readerItems = [
    { icon: HomeIcon, label: 'nav.home', href: '/' },
    { icon: FireIcon, label: 'nav.trending', href: '/trending' },
    { icon: BookmarkIcon, label: 'nav.library', href: '/library' },
    { icon: BookOpenIcon, label: 'nav.subscriptions', href: '/subscriptions' },
    { icon: ChartBarIcon, label: 'nav.readingStats', href: '/reader/stats' },
    { icon: MagnifyingGlassIcon, label: 'nav.search', href: '/search' },
    { icon: CogIcon, label: 'nav.settings', href: '/reader/settings' },
  ]

  const creatorItems = [
    { icon: ChartBarIcon, label: 'nav.dashboard', href: '/creator/dashboard' },
    { icon: PencilIcon, label: 'nav.upload', href: '/creator/upload' },
    { icon: DocumentTextIcon, label: 'nav.manageStories', href: '/creator/works' },
    { icon: PhotoIcon, label: 'nav.fanart', href: '/creator/fanart' },
    { icon: ChartBarIcon, label: 'nav.analytics', href: '/creator/analytics' },
    { icon: CurrencyDollarIcon, label: 'nav.monetization', href: '/creator/monetization' },
    { icon: CogIcon, label: 'nav.settings', href: '/creator/settings' },
  ]

  const contributorItems = [
    { icon: ChartBarIcon, label: 'nav.dashboard', href: '/contributor/dashboard' },
    { icon: BookOpenIcon, label: 'nav.translations', href: '/contributor/translations' },
    { icon: PhotoIcon, label: 'nav.fanart', href: '/contributor/fanart' },
  ]

  const currentItems = currentHub === 'reader' ? readerItems : currentHub === 'creator' ? creatorItems : contributorItems
  const isReaderChapterRoute = /^\/story\/[^/]+\/chapter\/[^/]+/.test(pathname)
  const isCreatorEditorRoute = pathname.startsWith('/creator/editor')
  const shouldShowMobileNav = !isReaderChapterRoute && !isCreatorEditorRoute
  const hubOptions: { id: 'reader' | 'creator' | 'contributor'; label: string; title: string; locked?: boolean }[] = [
    { id: 'reader', label: t('nav.reader'), title: t('nav.readerHub') },
    { id: 'creator', label: t('nav.creator'), title: t('nav.creatorHub'), locked: !session },
  ]
  if (isContributor) hubOptions.push({ id: 'contributor', label: t('nav.contributor'), title: t('nav.contributorHub') })

  return (
    <>
    <div className={`
      fixed left-0 top-0 h-full w-64 bg-gray-900 border-r border-gray-800/60
      transition-transform duration-300 ease-in-out z-50 overflow-hidden
      hidden md:block
      ${isCollapsed ? '-translate-x-48' : 'translate-x-0'}
    `}>
      <div className="flex flex-col h-full">
        {/* Logo and Collapse Button */}
        {isCollapsed ? (
          <div className="flex flex-col items-center py-3 gap-1 bg-[#34343a] border-b border-black/30">
            <a href="/" className="p-1">
              <img src="/logo-transparent.png" alt="Chapturs" className="w-8 h-8 rounded" />
            </a>
            <button
              onClick={onToggleCollapsed}
              className="p-1.5 rounded-lg hover:bg-white/10 text-gray-400 hover:text-white transition-colors"
              aria-label="Expand sidebar"
            >
              <ChevronDoubleRightIcon className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between px-4 py-3 bg-[#34343a] border-b border-black/30">
            <a href="/" className="flex items-center">
              <img src="/TransparentChaptursPill.png" alt="Chapturs" className="h-10 w-auto" />
            </a>
            <button
              onClick={onToggleCollapsed}
              className="p-1.5 rounded-lg hover:bg-white/10 text-gray-400 hover:text-white transition-colors"
              aria-label="Collapse sidebar"
            >
              <ChevronDoubleLeftIcon className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Hub Toggle */}
        <div className={`${isCollapsed ? 'px-1 py-3' : 'p-4'} border-b border-gray-800/60`}>
          {!isCollapsed ? (
            <div
              className="relative grid gap-1 bg-gray-800/60 rounded-lg p-1"
              style={{ gridTemplateColumns: `repeat(${hubOptions.length}, minmax(0, 1fr))` }}
            >
              <span
                aria-hidden="true"
                className={`absolute top-1 bottom-1 left-1 rounded-md shadow-sm transition-[transform,background-color] duration-200 ease-out ${
                  currentHub === 'contributor' ? 'bg-green-700/80' : 'bg-gray-700'
                }`}
                style={{
                  width: `calc((100% - 0.5rem - ${(hubOptions.length - 1) * 0.25}rem) / ${hubOptions.length})`,
                  transform: `translateX(calc(${Math.max(0, hubOptions.findIndex(o => o.id === currentHub))} * (100% + 0.25rem)))`,
                }}
              />
              {hubOptions.map((h) => (
                <button
                  key={h.id}
                  onClick={() => {
                    if (h.id === 'reader') {
                      onHubChange('reader')
                      if (window.location.pathname !== '/') router.push('/')
                      return
                    }
                    if (!session) {
                      handleSignIn()
                      return
                    }
                    onHubChange(h.id)
                    if (h.id === 'creator' && window.location.pathname !== '/creator/dashboard') router.push('/creator/dashboard')
                    if (h.id === 'contributor' && window.location.pathname !== '/contributor/dashboard') router.push('/contributor/dashboard')
                  }}
                  title={h.title}
                  className={`relative z-10 w-full px-2 py-1.5 text-sm font-medium rounded-md transition-colors truncate ${
                    currentHub === h.id
                      ? 'text-white'
                      : 'text-gray-400 hover:text-gray-200'
                  } ${h.locked ? 'opacity-50' : ''}`}
                >
                  {h.locked ? <span className="mr-1 text-xs">🔒</span> : null}
                  {h.label}
                </button>
              ))}
            </div>
          ) : (
              <button
                onClick={() => {
                  if (currentHub === 'creator' && !session) {
                    handleSignIn()
                    return
                  }
                  
                  let newHub: 'reader' | 'creator' | 'contributor' = 'reader'
                  if (currentHub === 'reader') newHub = 'creator'
                  else if (currentHub === 'creator' && isContributor) newHub = 'contributor'
                  else if (currentHub === 'creator') newHub = 'reader'
                  else if (currentHub === 'contributor') newHub = 'reader'
                  
                  onHubChange(newHub)
                  if (newHub === 'reader') router.push('/')
                  else if (newHub === 'creator') router.push('/creator/dashboard')
                  else router.push('/contributor/dashboard')
                }}
                className="w-full p-2 rounded-lg hover:bg-gray-800 text-gray-500 hover:text-gray-300 dark:text-gray-400"
              >
                {currentHub === 'reader' ? (
                  <BookOpenIcon className="w-6 h-6 text-gray-500 dark:text-gray-400" />
                ) : currentHub === 'creator' ? (
                  <PencilIcon className="w-6 h-6 text-gray-500 dark:text-gray-400" />
                ) : (
                  <SparklesIcon className="w-6 h-6 text-green-500" />
                )}
              </button>
          )}
        </div>

        {/* Navigation Items */}
        <nav className={`flex-1 min-h-0 overflow-y-auto ${isCollapsed ? 'px-1 py-4' : 'px-4 py-4'} space-y-2`} role="navigation" aria-label="Main navigation">
          {currentItems.map((item) => {
            const IconComponent = item.icon
            const isCreatorItem = currentHub === 'creator'
            const requiresAuth = isCreatorItem && !session
            const isActive = item.href === '/'
              ? pathname === '/'
              : pathname.startsWith(item.href)
            
            return (
              <a
                key={item.href}
                href={requiresAuth ? '#' : item.href}
                onClick={(e) => {
                  if (requiresAuth) {
                    e.preventDefault()
                    handleSignIn()
                  }
                }}
                className={`
                  flex items-center rounded-lg text-sm font-medium
                  ${isCollapsed ? 'justify-center px-2 py-2' : 'px-3 py-2'}
                  ${requiresAuth 
                    ? 'text-gray-600 cursor-pointer hover:text-gray-500' 
                    : isActive
                      ? 'bg-blue-500/10 text-blue-300 border-l-2 border-blue-500'
                      : 'text-gray-400 hover:bg-gray-800 hover:text-white border-l-2 border-transparent'
                  }
                  transition-colors
                `}
                title={requiresAuth ? `${t(item.label as any)} (${t('nav.signIn')})` : t(item.label as any)}
                aria-current={isActive ? 'page' : undefined}
              >
                <IconComponent className={`w-5 h-5 flex-shrink-0 ${isActive ? 'text-blue-600 dark:text-blue-400' : ''}`} />
                <span className={`flex-1 overflow-hidden whitespace-nowrap transition-all duration-300 ease-in-out ${
                  isCollapsed ? 'max-w-0 opacity-0 ml-0' : 'max-w-[180px] opacity-100 ml-3'
                }`}>
                  {t(item.label as any)}
                </span>
                {!isCollapsed && requiresAuth && (
                  <span className="text-xs">🔒</span>
                )}
              </a>
            )
          })}
        </nav>

        {/* Authentication Section */}
        <div className={`${isCollapsed ? 'px-1 py-4' : 'p-4'} border-t border-gray-800/60`}>
          {status === 'loading' ? (
            <div className="flex items-center justify-center py-2">
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600"></div>
            </div>
          ) : session ? (
            <div className="space-y-2">
              {/* User Profile Link */}
              <a
                href={currentHub === 'creator' ? '/creator/profile/edit' : `/profile/${username || session.user?.id}`}
                className={`
                  flex items-center w-full rounded-lg
                  hover:bg-gray-800 transition-colors
                  ${isCollapsed ? 'justify-center p-2' : 'px-3 py-2'}
                `}
                title={isCollapsed ? 'View Profile' : undefined}
              >
                {!isCollapsed ? (
                  <>
                    <img
                      src={session.user?.image || ''}
                      alt="Profile"
                      className="w-8 h-8 rounded-full flex-shrink-0"
                    />
                    <div className="flex-1 min-w-0 ml-3">
                      <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                        {session.user?.name}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                        {currentHub === 'creator' ? 'Edit Profile →' : 'View Profile →'}
                      </p>
                    </div>
                  </>
                ) : (
                  <img
                    src={session.user?.image || ''}
                    alt="Profile"
                    className="w-8 h-8 rounded-full"
                  />
                )}
              </a>
              
              {/* Notifications */}
              <NotificationBell isCollapsed={isCollapsed} />

              {/* Sign Out Button */}
              <button
                onClick={handleSignOut}
                className={`
                  flex items-center w-full rounded-lg text-sm font-medium
                  text-red-400 hover:bg-red-900/20
                  transition-colors
                  ${isCollapsed ? 'justify-center p-2' : 'px-3 py-2'}
                `}
                title={isCollapsed ? 'Sign Out' : undefined}
                aria-label="Sign out of your account"
              >
                <ArrowRightOnRectangleIcon className="w-5 h-5 flex-shrink-0" />
                <span className={`overflow-hidden whitespace-nowrap transition-all duration-300 ease-in-out ${
                  isCollapsed ? 'max-w-0 opacity-0 ml-0' : 'max-w-[100px] opacity-100 ml-3'
                }`}>Sign Out</span>
              </button>
            </div>
          ) : (
            <button
              onClick={handleSignIn}
              className={`
                flex items-center w-full rounded-lg text-sm font-medium
                text-blue-400 hover:bg-blue-900/20
                transition-colors
                ${isCollapsed ? 'justify-center p-2' : 'px-3 py-2'}
              `}
              title={isCollapsed ? 'Sign In' : undefined}
              aria-label="Sign in with Google"
            >
              <ArrowLeftOnRectangleIcon className="w-5 h-5 flex-shrink-0" />
              <span className={`overflow-hidden whitespace-nowrap transition-all duration-300 ease-in-out ${
                isCollapsed ? 'max-w-0 opacity-0 ml-0' : 'max-w-[100px] opacity-100 ml-3'
              }`}>{t('nav.signIn')}</span>
            </button>
          )}
        </div>
      </div>
    </div>
    
    {/* Mobile Bottom Navigation */}
    {shouldShowMobileNav && (
    <div className="md:hidden fixed bottom-0 left-0 right-0 bg-gray-900 border-t border-gray-800 z-50 overflow-visible pb-safe">
      {currentHub === 'reader' ? (
        /* Reader hub: Library | Subscriptions | [Logo Home] | Search | Settings */
        <div className="flex items-center justify-around px-1 h-14 overflow-visible">
          <Link
            href="/library"
            className={`flex flex-col items-center gap-0.5 px-3 py-1 text-xs font-medium transition-colors ${
              pathname.startsWith('/library') ? 'text-blue-400' : 'text-gray-500'
            }`}
          >
            <BookmarkIcon className="w-5 h-5" />
            <span>{t('nav.library')}</span>
          </Link>
          <Link
            href="/subscriptions"
            className={`flex flex-col items-center gap-0.5 px-3 py-1 text-xs font-medium transition-colors ${
              pathname.startsWith('/subscriptions') ? 'text-blue-400' : 'text-gray-500'
            }`}
          >
            <BookOpenIcon className="w-5 h-5" />
            <span>{t('nav.following')}</span>
          </Link>

          {/* Centre — logo Home button, lifted above the bar */}
          <Link href="/" className={`flex flex-col items-center gap-1 -translate-y-3 flex-shrink-0 text-xs font-bold transition-colors ${
            pathname === '/' ? 'text-blue-400' : 'text-gray-400'
          }`}>
            <span className="bg-white rounded-2xl p-1.5 shadow-lg flex items-center justify-center">
              <img src="/logo-transparent.png" alt="Home" className="w-9 h-9" />
            </span>
            <span>{t('nav.home')}</span>
          </Link>

          <Link
            href="/search"
            className={`flex flex-col items-center gap-0.5 px-3 py-1 text-xs font-medium transition-colors ${
              pathname.startsWith('/search') ? 'text-blue-400' : 'text-gray-500'
            }`}
          >
            <MagnifyingGlassIcon className="w-5 h-5" />
            <span>{t('nav.search')}</span>
          </Link>
          <Link
            href="/notifications"
            className={`flex flex-col items-center gap-0.5 px-3 py-1 text-xs font-medium transition-colors ${
              pathname.startsWith('/notifications') ? 'text-blue-400' : 'text-gray-500'
            }`}
          >
            <div className="relative">
              {mobileUnreadCount > 0
                ? <BellAlertIcon className="w-5 h-5 text-blue-400" />
                : <BellIcon className="w-5 h-5" />
              }
              {mobileUnreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-red-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center leading-none">
                  {mobileUnreadCount > 9 ? '9+' : mobileUnreadCount}
                </span>
              )}
            </div>
            <span>Alerts</span>
          </Link>
        </div>
      ) : (
        /* Creator hub: first 5 creator items, unchanged */
        <div className="flex justify-around items-center px-2 py-2">
          {currentItems.slice(0, 5).map((item) => {
            const IconComponent = item.icon
            const requiresAuth = !session
            return (
              <Link
                key={item.href}
                href={requiresAuth ? '#' : item.href}
                onClick={(e) => {
                  if (requiresAuth) {
                    e.preventDefault()
                    handleSignIn()
                  }
                }}
                className={`flex flex-col items-center justify-center p-2 rounded-lg text-xs font-medium transition-colors ${
                  requiresAuth
                    ? 'text-gray-600'
                    : pathname.startsWith(item.href)
                    ? 'text-blue-400'
                    : 'text-gray-400'
                }`}
              >
                <IconComponent className="w-6 h-6 mb-1" />
                <span className="truncate w-14 text-center">{t(item.label as any)}</span>
              </Link>
            )
          })}
        </div>
      )}
    </div>
    )}
    </>
  )
}
