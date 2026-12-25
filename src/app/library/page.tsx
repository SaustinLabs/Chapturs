'use client'

import { useState, useEffect } from 'react'
import Image from 'next/image'
import { useUser } from '@/hooks/useUser'
import { signIn } from 'next-auth/react'
import { BookmarkIcon, UserIcon, HeartIcon } from '@heroicons/react/24/outline'
import { BookmarkIcon as BookmarkSolidIcon } from '@heroicons/react/24/solid'
import { Skeleton } from '@/components/ui/Skeleton'
import { EmptyState } from '@/components/ui/EmptyState'
import DataService from '@/lib/api/DataService'
import { resolveCoverSrc } from '@/lib/images'
import { useT } from '@/components/I18nProvider'

interface LibraryItem {
  id: string
  type: 'subscription' | 'bookmark'
  title: string
  author: string
  authorId?: string
  workId?: string
  description?: string
  lastUpdated: string
  coverImage?: string
  genres: string[]
  status: string
  shelf?: string
}

const SHELF_KEYS = {
  all: 'library.allBookmarks',
  reading: 'library.reading',
  want_to_read: 'library.wantToRead',
  on_hold: 'library.onHold',
  finished: 'library.finished',
} as const

export default function LibraryPage() {
  const { t } = useT()
  const { userId, isAuthenticated, isLoading } = useUser()
  const [libraryItems, setLibraryItems] = useState<LibraryItem[]>([])
  const [activeTab, setActiveTab] = useState<'all' | 'subscriptions' | 'bookmarks'>('all')
  const [shelfFilter, setShelfFilter] = useState<'all' | 'reading' | 'want_to_read' | 'on_hold' | 'finished'>('all')
  const [loading, setLoading] = useState(true)
  const [resumeMap, setResumeMap] = useState<Record<string, string>>({})

  useEffect(() => {
    if (!isAuthenticated && !isLoading) {
      // Show sign-in prompt for unauthenticated users
      return
    }

    if (userId) {
      loadLibraryData()
    }
  }, [userId, isAuthenticated, isLoading])

  const loadLibraryData = async () => {
    try {
      setLoading(true)
      const libraryData = await DataService.getUserLibrary(userId!)
      setLibraryItems(libraryData)

      // Fetch reading progress for all bookmarked works in parallel
      const bookmarks = libraryData.filter((item: LibraryItem) => item.type === 'bookmark' && item.workId)
      if (bookmarks.length > 0) {
        const progressResults = await Promise.allSettled(
          bookmarks.map((item: LibraryItem) =>
            fetch(`/api/reading-progress?workId=${item.workId}`).then((r) => r.json())
          )
        )
        const map: Record<string, string> = {}
        bookmarks.forEach((item: LibraryItem, i: number) => {
          const result = progressResults[i]
          if (result.status === 'fulfilled' && result.value?.sectionId) {
            map[item.workId!] = result.value.sectionId
          }
        })
        setResumeMap(map)
      }
    } catch (error) {
      console.error('Failed to load library data:', error)
      setLibraryItems([])
    } finally {
      setLoading(false)
    }
  }

  const removeSubscription = async (authorId: string) => {
    if (!userId) return
    try {
      await DataService.toggleSubscription(authorId, userId)
      setLibraryItems(items => items.filter(item => !(item.type === 'subscription' && item.authorId === authorId)))
    } catch (error) {
      console.error('Failed to remove subscription:', error)
    }
  }

  const removeBookmark = async (workId: string) => {
    if (!userId) return
    try {
      await DataService.toggleBookmark(workId, userId)
      setLibraryItems(items => items.filter(item => !(item.type === 'bookmark' && item.workId === workId)))
    } catch (error) {
      console.error('Failed to remove bookmark:', error)
    }
  }

  const filteredItems = libraryItems.filter(item => {
    if (activeTab === 'subscriptions') return item.type === 'subscription'
    if (activeTab === 'bookmarks') {
      if (item.type !== 'bookmark') return false
      return shelfFilter === 'all' || item.shelf === shelfFilter
    }
    return true
  })

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600 dark:text-gray-400">{t('library.loading')}</p>
        </div>
      </div>
    )
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center px-4">
        <div className="text-center max-w-md">
          <BookmarkIcon className="w-16 h-16 text-gray-500 mx-auto mb-4 dark:text-gray-400" />
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
            {t('library.title')}
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mb-6">
            {t('library.signInHint')}
          </p>
          <button
            onClick={() => signIn('google')}
            className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors"
          >
            {t('library.signInButton')}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
            {t('library.title')}
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            {t('library.subtitle')}
          </p>
        </div>

        {/* Tabs */}
        <div className="mb-6">
          <div className="border-b border-gray-200 dark:border-gray-700">
            <nav className="-mb-px flex space-x-8">
              <button
                onClick={() => { setActiveTab('all'); setShelfFilter('all') }}
                className={`py-2 px-1 border-b-2 font-medium text-sm transition-colors ${
                  activeTab === 'all'
                    ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-300'
                }`}
              >
                {t('library.allTab')} ({libraryItems.length})
              </button>
              <button
                onClick={() => { setActiveTab('subscriptions'); setShelfFilter('all') }}
                className={`py-2 px-1 border-b-2 font-medium text-sm transition-colors inline-flex items-center ${
                  activeTab === 'subscriptions'
                    ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-300'
                }`}
              >
                <UserIcon className="w-4 h-4 mr-1" />
                {t('library.subscriptionsTab')} ({libraryItems.filter(item => item.type === 'subscription').length})
              </button>
              <button
                onClick={() => { setActiveTab('bookmarks'); setShelfFilter('all') }}
                className={`py-2 px-1 border-b-2 font-medium text-sm transition-colors inline-flex items-center ${
                  activeTab === 'bookmarks'
                    ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-300'
                }`}
              >
                <BookmarkSolidIcon className="w-4 h-4 mr-1" />
                {t('library.bookmarksTab')} ({libraryItems.filter(item => item.type === 'bookmark').length})
              </button>
            </nav>
          </div>

          {/* Shelf filter pills (visible only when Bookmarks tab is active) */}
          {activeTab === 'bookmarks' && (
            <div className="flex flex-wrap gap-2 mt-4">
              {(['all', 'reading', 'want_to_read', 'on_hold', 'finished'] as const).map((shelf) => (
                <button
                  key={shelf}
                  onClick={() => setShelfFilter(shelf)}
                  className={`px-3 py-1 text-sm rounded-full border transition-colors ${
                    shelfFilter === shelf
                      ? 'bg-violet-600 border-violet-600 text-white'
                      : 'border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-400 hover:border-violet-400 dark:hover:border-violet-400'
                  }`}
                >
                  {t(SHELF_KEYS[shelf])}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Content */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <Skeleton key={i} variant="rectangular" height={120} />
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <EmptyState
            icon={
              activeTab === 'subscriptions' ? <UserIcon className="w-12 h-12" /> :
              activeTab === 'bookmarks' ? <BookmarkIcon className="w-12 h-12" /> :
              <HeartIcon className="w-12 h-12" />
            }
            title={t('library.emptyTitle', { what: activeTab === 'all' ? t('library.allTab') : activeTab === 'subscriptions' ? t('library.subscriptionsTab') : t('library.bookmarksTab') })}
            description={
              activeTab === 'subscriptions' 
                ? t('library.subscribeHint')
                : activeTab === 'bookmarks'
                ? t('library.bookmarkHint')
                : t('library.emptyHint')
            }
          />
        ) : (
          <div className="grid gap-6">
            {filteredItems.map((item) => (
              <div
                key={item.id}
                className="min-w-0 bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6 hover:shadow-lg transition-shadow"
              >
                <div className="flex items-start gap-4 min-w-0">
                  {/* Cover image (bookmarks only) */}
                  {item.type === 'bookmark' && item.workId && (
                    <div className="flex-shrink-0">
                      {resolveCoverSrc(item.workId, item.coverImage) ? (
                        <Image
                          src={resolveCoverSrc(item.workId, item.coverImage)!}
                          alt={item.title}
                          width={64}
                          height={88}
                          className="w-16 h-22 rounded object-cover shadow-sm"
                        />
                      ) : (
                        <div className="w-16 h-22 bg-gradient-to-br from-blue-500 to-purple-600 rounded flex items-center justify-center">
                          <BookmarkSolidIcon className="w-6 h-6 text-white" />
                        </div>
                      )}
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center mb-2">
                      {item.type === 'subscription' ? (
                        <UserIcon className="w-5 h-5 text-blue-600 mr-2 dark:text-blue-400" />
                      ) : (
                        <BookmarkSolidIcon className="w-5 h-5 text-yellow-600 mr-2 dark:text-yellow-400" />
                      )}
                      <span className="text-sm font-medium text-gray-600 dark:text-gray-400 capitalize">
                        {item.type}
                      </span>
                    </div>
                    
                    <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-1">
                      {item.title}
                    </h3>
                    
                    <p className="text-gray-600 dark:text-gray-400 mb-1">
                      by {item.author}
                    </p>
                    
                    {item.description && (
                      <p className="text-gray-600 dark:text-gray-400 mb-3 line-clamp-2">
                        {item.description}
                      </p>
                    )}
                    
                    <div className="flex flex-wrap gap-2 mb-3">
                      {Array.isArray(item.genres) && item.genres.slice(0, 3).map((genre) => (
                        <span
                          key={genre}
                          className="px-2 py-1 bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 text-xs rounded"
                        >
                          {genre}
                        </span>
                      ))}
                      <span
                        className={`px-2 py-1 text-xs rounded ${
                          item.status === 'ongoing'
                            ? 'bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200'
                            : 'bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-200'
                        }`}
                      >
                        {item.status === 'ongoing' ? 'Ongoing' : 'Complete'}
                      </span>
                    </div>
                    
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      Last updated: {new Date(item.lastUpdated).toLocaleDateString()}
                    </p>
                  </div>
                  
                  <div className="flex items-center gap-2 mt-3 flex-wrap">
                    <a
                      href={item.type === 'subscription' ? `/profile/${item.authorId}` : `/story/${item.workId}`}
                      className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white text-sm rounded transition-colors"
                    >
                      View
                    </a>
                    {item.type === 'bookmark' && item.workId && resumeMap[item.workId] && (
                      <a
                        href={`/story/${item.workId}/chapter/${resumeMap[item.workId]}`}
                        className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white text-sm rounded transition-colors"
                      >
                        {t('library.resume')}
                      </a>
                    )}
                    {item.type === 'bookmark' && item.workId && (
                      <select
                        value={item.shelf || 'reading'}
                        onChange={async (e) => {
                          const shelf = e.target.value
                          try {
                            await fetch('/api/bookmarks', {
                              method: 'PATCH',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ workId: item.workId, shelf }),
                            })
                            setLibraryItems(prev =>
                              prev.map(i => i.id === item.id ? { ...i, shelf } : i)
                            )
                          } catch (err) {
                            console.error('Failed to update shelf:', err)
                          }
                        }}
                        className="px-2 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 cursor-pointer min-w-0 max-w-[150px]"
                      >
                        <option value="reading">{t('library.reading')}</option>
                        <option value="want_to_read">{t('library.wantToRead')}</option>
                        <option value="on_hold">{t('library.onHold')}</option>
                        <option value="finished">{t('library.finished')}</option>
                      </select>
                    )}
                    <button
                      onClick={() => {
                        if (item.type === 'subscription' && item.authorId) {
                          removeSubscription(item.authorId)
                        } else if (item.type === 'bookmark' && item.workId) {
                          removeBookmark(item.workId)
                        }
                      }}
                      className="px-3 py-1 bg-red-600 hover:bg-red-700 text-white text-sm rounded transition-colors"
                    >
                      {t('library.remove')}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
