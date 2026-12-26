import AppLayout from '@/components/AppLayout'
import SeriesManager from '@/components/SeriesManager'
import { auth } from '@/auth-edge'
import { redirect } from 'next/navigation'
import { cookies, headers } from 'next/headers'
import { prisma } from '@/lib/database/PrismaService'
import { DEFAULT_LOCALE, LOCALE_COOKIE, isLocale, translate } from '@/lib/i18n'

export default async function CreatorSeriesPage() {
  const session = await auth()
  if (!session?.user?.id) redirect('/login')

  const author = await prisma.author.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  })

  if (!author) redirect('/creator/dashboard')

  const hdrs = await headers()
  const cookieStore = await cookies()
  const headerLocale = hdrs.get('x-chapturs-locale')
  const cookieLocale = cookieStore.get(LOCALE_COOKIE)?.value
  const locale = isLocale(headerLocale) ? headerLocale : isLocale(cookieLocale) ? cookieLocale : DEFAULT_LOCALE

  return (
    <AppLayout>
      <div className="max-w-6xl mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-white">{translate(locale, 'monet.seriesManagerTitle')}</h1>
          <p className="text-gray-500 text-sm mt-1 dark:text-gray-400">
            {translate(locale, 'monet.seriesManagerSubtitle')}
          </p>
        </div>
        <SeriesManager authorId={author.id} />
      </div>
    </AppLayout>
  )
}
