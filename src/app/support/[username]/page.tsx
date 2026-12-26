import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import AppLayout from '@/components/AppLayout'
import TipButton from '@/components/TipButton'
import { prisma } from '@/lib/database/PrismaService'
import { getServerT, getServerLocale } from '@/lib/i18n-server'
import { translate } from '@/lib/i18n'
import { penNameOf } from '@/lib/penName'

interface Props {
  params: Promise<{ username: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username } = await params
  const locale = await getServerLocale()
  const user = await prisma.user.findUnique({
    where: { username },
    select: { username: true, displayName: true, authorProfile: { select: { displayName: true } } },
  })
  const name = penNameOf(user?.authorProfile ? { displayName: user.authorProfile.displayName, user } : null, user?.displayName || username)
  return {
    title: translate(locale, 'support.title', { name }),
    description: translate(locale, 'support.subtitle', { name }),
    alternates: { canonical: `https://chapturs.com/support/${username}` },
  }
}

export default async function SupportPage({ params }: Props) {
  const { username } = await params
  const t = await getServerT()

  const user = await prisma.user.findUnique({
    where: { username },
    select: {
      id: true,
      username: true,
      displayName: true,
      avatar: true,
      bio: true,
      authorProfile: {
        select: {
          id: true,
          displayName: true,
          bio: true,
          profileImage: true,
          _count: { select: { works: true } },
        },
      },
    },
  })

  if (!user || !user.authorProfile) notFound()

  const author = user.authorProfile
  const name = penNameOf({ displayName: author.displayName, user }, user.displayName || user.username)
  const avatar = author.profileImage || user.avatar || undefined
  const bio = author.bio || user.bio || ''

  return (
    <AppLayout>
      <div className="max-w-2xl mx-auto px-4 py-12">
        <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-8 text-center shadow-sm">
          {avatar ? (
            <img
              src={avatar}
              alt={name}
              className="w-24 h-24 rounded-full object-cover mx-auto mb-4 border border-gray-200 dark:border-gray-700"
            />
          ) : (
            <div className="w-24 h-24 rounded-full mx-auto mb-4 bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-3xl">✍️</div>
          )}

          <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-1">{t('support.title', { name })}</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">@{user.username}</p>

          {bio && <p className="text-sm text-gray-600 dark:text-gray-300 max-w-md mx-auto mb-6 whitespace-pre-line">{bio.slice(0, 400)}</p>}

          <p className="text-sm text-gray-700 dark:text-gray-300 max-w-md mx-auto mb-6 leading-relaxed">
            {t('support.subtitle', { name })}
          </p>

          <div className="flex justify-center mb-3">
            <TipButton
              authorId={author.id}
              authorName={name}
              label={t('support.tipCta', { name })}
              className="px-6 py-3 rounded-lg bg-pink-600 hover:bg-pink-500 text-white font-medium text-sm transition-colors inline-flex items-center gap-2"
            />
          </div>
          <p className="text-xs text-gray-500 dark:text-gray-400 mb-8">{t('support.signInNote')}</p>

          <div className="flex items-center justify-center gap-4 text-sm">
            <Link href={`/profile/${user.username}`} className="text-blue-600 dark:text-blue-400 hover:underline">
              {t('support.viewProfile', { name })}
            </Link>
            <span className="text-gray-300 dark:text-gray-700">•</span>
            <Link href={`/profile/${user.username}#works`} className="text-blue-600 dark:text-blue-400 hover:underline">
              {t('support.explore', { name })}
            </Link>
          </div>
        </div>
      </div>
    </AppLayout>
  )
}
