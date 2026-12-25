'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import AppLayout from '@/components/AppLayout'
import { useUser } from '@/hooks/useUser'
import { signIn } from 'next-auth/react'
import { useToast } from '@/components/ui/Toast'
import { useT } from '@/components/I18nProvider'
import { Skeleton } from '@/components/ui/Skeleton'
import { EmptyState } from '@/components/ui/EmptyState'
import { 
  BellIcon, 
  BellSlashIcon,
  ClockIcon,
  BookOpenIcon,
  EyeIcon
} from '@heroicons/react/24/outline'

export default function SubscriptionsPage() {
  const { t } = useT()
  const { isAuthenticated, userName, isLoading } = useUser()

  if (isLoading) {
    return (
      <AppLayout>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="animate-pulse">
            <div className="h-8 bg-gray-200 dark:bg-gray-700 rounded w-1/4 mb-6"></div>
            <div className="space-y-4">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="h-32 bg-gray-200 dark:bg-gray-700 rounded"></div>
              ))}
            </div>
          </div>
        </div>
      </AppLayout>
    )
  }

  if (!isAuthenticated) {
    return (
      <AppLayout>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center py-12">
            <BookOpenIcon className="mx-auto h-12 w-12 text-gray-500 dark:text-gray-400" />
            <h1 className="mt-4 text-3xl font-bold text-gray-900 dark:text-white">
              {t('subs.yourSubs')}
            </h1>
            <p className="mt-2 text-gray-600 dark:text-gray-400 max-w-md mx-auto">
              {t('subs.signInHint')}
            </p>
            <div className="mt-8">
              <button
                onClick={() => signIn('google')}
                className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
              >
                {t('subs.signInButton')}
              </button>
            </div>
            <div className="mt-6 text-sm text-gray-500 dark:text-gray-400">
              <p>{t('subs.browseWithout')}</p>
              <div className="mt-2 space-x-4">
                <a href="/browse" className="text-blue-600 hover:text-blue-800 dark:text-blue-200">
                  {t('subs.discover')}
                </a>
                <a href="/" className="text-blue-600 hover:text-blue-800 dark:text-blue-200">
                  {t('subs.readingFeed')}
                </a>
              </div>
            </div>
          </div>
        </div>
      </AppLayout>
    )
  }

  return <AuthenticatedSubscriptionsView />
}

function AuthenticatedSubscriptionsView() {
  const { t } = useT()
  const router = useRouter()
  const { toast } = useToast()
  const [subscriptions, setSubscriptions] = useState<Array<{
    id: string
    subscribedAt: string
    notificationsEnabled: boolean
    author: {
      id: string
      username: string
      displayName?: string | null
      avatar?: string | null
    }
    story: {
      id: string
      title: string
      description: string
      coverImage?: string | null
      status: string
      updatedAt: string
      genres: string[]
      tags: string[]
      chapterCount: number
      firstSectionId: string | null
      statistics: {
        views: number
        subscribers: number
        averageRating: number
        ratingCount: number
      }
    }
  }>>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [limit] = useState(12)
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [hasNextPage, setHasNextPage] = useState(false)
  const [hasPrevPage, setHasPrevPage] = useState(false)
  const [sortBy, setSortBy] = useState<'updated' | 'subscribed' | 'alphabetical'>('updated')

  useEffect(() => {
    const loadSubscriptions = async () => {
      try {
        setLoading(true)
        setError(null)
        const params = new URLSearchParams({
          page: String(page),
          limit: String(limit),
          sort: sortBy,
        })
        if (query.trim()) {
          params.set('q', query.trim())
        }

        const response = await fetch(`/api/subscriptions?${params.toString()}`)
        if (!response.ok) {
          throw new Error('Failed to load subscriptions')
        }
        const payload = await response.json()
        const data = payload?.data || payload || {}
        const items = data?.items || []
        setSubscriptions(items)
        setTotal(data?.total || 0)
        setTotalPages(data?.totalPages || 1)
        setHasNextPage(Boolean(data?.hasNextPage))
        setHasPrevPage(Boolean(data?.hasPrevPage))
      } catch (fetchError) {
        console.error('Failed to load subscriptions:', fetchError)
        setError(t('subs.loadError'))
      } finally {
        setLoading(false)
      }
    }

    loadSubscriptions()
  }, [limit, page, query, sortBy])

  const toggleNotifications = async (authorId: string, currentState: boolean) => {
    try {
      const response = await fetch('/api/subscriptions', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          authorId,
          notificationsEnabled: !currentState,
        })
      })

      if (!response.ok) {
        throw new Error('Failed to update notification preferences')
      }

      setSubscriptions((prev) =>
        prev.map((sub) =>
          sub.author.id === authorId
            ? { ...sub, notificationsEnabled: !currentState }
            : sub
        )
      )
      toast.success(currentState ? 'Notifications disabled' : 'Notifications enabled')
    } catch (toggleError) {
      console.error('Failed to toggle notifications:', toggleError)
      toast.error('Could not update notification preference. Please try again.')
    }
  }

  const unsubscribe = async (authorId: string) => {
    try {
      const response = await fetch('/api/subscriptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ authorId })
      })

      if (!response.ok) {
        throw new Error('Failed to unsubscribe')
      }

      setSubscriptions((prev) => prev.filter((sub) => sub.author.id !== authorId))
      toast.success('Unsubscribed successfully.')
    } catch (unsubscribeError) {
      console.error('Failed to unsubscribe:', unsubscribeError)
      toast.error('Could not unsubscribe. Please try again.')
    }
  }

  const getReadingStatus = (subscription: (typeof subscriptions)[number]) => {
    const totalChapters = subscription.story.chapterCount
    let lastRead = 0

    try {
      const lastSection = window.localStorage.getItem(`reader-last-chapter-${subscription.story.id}`)
      if (lastSection) {
        lastRead = Math.min(subscription.story.chapterCount, 1)
      }
    } catch {
      // ignore local storage read errors
    }
    
    if (lastRead === 0) {
      return { status: 'unread', text: 'Not started', color: 'text-gray-500' }
    } else if (lastRead >= totalChapters) {
      return { status: 'caught-up', text: 'Caught up', color: 'text-green-600' }
    } else {
      const unreadCount = totalChapters - lastRead
      return { 
        status: 'behind', 
        text: `${unreadCount} chapter${unreadCount > 1 ? 's' : ''} behind`, 
        color: 'text-blue-600' 
      }
    }
  }

  return (
    <AppLayout>
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white">{t('subs.title')}</h1>
            <p className="text-gray-600 dark:text-gray-400 mt-1">
              {t('subs.subtitle')}
            </p>
          </div>
          <div className="flex items-center space-x-4">
            <input
              value={query}
              onChange={(e) => {
                setPage(1)
                setQuery(e.target.value)
              }}
              placeholder={t('subs.searchPlaceholder')}
              className="w-60 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
            />
            <select
              value={sortBy}
              onChange={(e) => {
                setPage(1)
                setSortBy(e.target.value as any)
              }}
              className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
            >
              <option value="updated">{t('subs.recentlyUpdated')}</option>
              <option value="subscribed">{t('subs.recentlySubscribed')}</option>
              <option value="alphabetical">{t('subs.alphabetical')}</option>
            </select>
          </div>
        </div>

        {loading && (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} variant="rectangular" height={128} />
            ))}
          </div>
        )}

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 text-red-700 px-4 py-3 text-sm dark:text-red-300">
            {error}
          </div>
        )}

        {/* Subscriptions List */}
        {!loading && subscriptions.length === 0 ? (
          <EmptyState
            icon={<span className="text-5xl">📚</span>}
            title={t('subs.noSubs')}
            description={t('subs.noSubsHint')}
          />
        ) : (
          <div className="space-y-4">
            {subscriptions.map((subscription) => {
              const readingStatus = getReadingStatus(subscription)
              
              return (
                <div key={subscription.id} className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-6 hover:shadow-lg transition-shadow">
                  <div className="flex items-start space-x-4">
                    {/* Story Cover/Thumbnail */}
                    <div className="flex-shrink-0">
                      <div className="w-16 h-20 bg-gray-200 dark:bg-gray-700 rounded-md flex items-center justify-center">
                        <BookOpenIcon className="w-8 h-8 text-gray-500 dark:text-gray-400" />
                      </div>
                    </div>

                    {/* Story Information */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-1">
                            {subscription.story.title}
                          </h3>
                          <div className="flex items-center space-x-2 text-sm text-gray-600 dark:text-gray-400 mb-2">
                            <img
                              src={subscription.author.avatar || '/default-avatar.png'}
                              alt={subscription.author.username}
                              className="w-5 h-5 rounded-full"
                            />
                            <span>{subscription.author.displayName || subscription.author.username}</span>
                            <span>•</span>
                            <span className={readingStatus.color}>
                              {readingStatus.text}
                            </span>
                          </div>
                          <p className="text-sm text-gray-600 dark:text-gray-400 line-clamp-2 mb-3">
                            {subscription.story.description}
                          </p>
                          
                          {/* Genres */}
                          <div className="flex flex-wrap gap-2 mb-3">
                            {subscription.story.genres.slice(0, 3).map((genre) => (
                              <span
                                key={genre}
                                className="px-2 py-1 bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 text-xs rounded-full"
                              >
                                {genre}
                              </span>
                            ))}
                          </div>

                          {/* Stats */}
                          <div className="flex items-center space-x-4 text-sm text-gray-500 dark:text-gray-400">
                            <div className="flex items-center space-x-1">
                              <EyeIcon className="w-4 h-4" />
                              <span>{subscription.story.statistics.views.toLocaleString()}</span>
                            </div>
                            <div className="flex items-center space-x-1">
                              <ClockIcon className="w-4 h-4" />
                              <span>Updated {new Date(subscription.story.updatedAt).toLocaleDateString()}</span>
                            </div>
                          </div>
                        </div>

                        {/* Action Buttons */}
                        <div className="flex items-center space-x-2 ml-4">
                          <button
                            onClick={() => toggleNotifications(subscription.author.id, subscription.notificationsEnabled)}
                            className={`p-2 rounded-lg transition-colors ${
                              subscription.notificationsEnabled
                                ? 'text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20'
                                : 'text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700'
                            }`}
                            title={subscription.notificationsEnabled ? t('subs.disableNotif') : t('subs.enableNotif')}
                          >
                            {subscription.notificationsEnabled ? (
                              <BellIcon className="w-5 h-5" />
                            ) : (
                              <BellSlashIcon className="w-5 h-5" />
                            )}
                          </button>
                          
                          <button
                            onClick={() => unsubscribe(subscription.author.id)}
                            className="px-3 py-1.5 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors dark:text-red-400"
                          >
                            {t('subs.unsubscribe')}
                          </button>
                          
                          <button
                            className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
                            onClick={() => {
                              if (subscription.story.firstSectionId) {
                                router.push(`/story/${subscription.story.id}/chapter/${subscription.story.firstSectionId}`)
                                return
                              }
                              router.push(`/story/${subscription.story.id}`)
                            }}
                          >
                            {readingStatus.status === 'unread' ? t('story.startReading') : t('subs.continue')}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )
            })}

            {!loading && subscriptions.length > 0 && (
              <div className="flex items-center justify-between pt-2">
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  {t('subs.showing', { count: subscriptions.length, total })}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                    disabled={!hasPrevPage}
                    className="px-3 py-1.5 text-sm rounded border border-gray-300 dark:border-gray-600 disabled:opacity-50"
                  >
                    {t('reader.prev')}
                  </button>
                  <span className="text-sm text-gray-600 dark:text-gray-300">
                    {t('subs.pageOf', { page, total: totalPages })}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPage((prev) => prev + 1)}
                    disabled={!hasNextPage}
                    className="px-3 py-1.5 text-sm rounded border border-gray-300 dark:border-gray-600 disabled:opacity-50"
                  >
                    {t('reader.next')}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </AppLayout>
  )
}
