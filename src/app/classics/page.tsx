import type { Metadata } from 'next'
import Link from 'next/link'
import { prisma } from '@/lib/database/PrismaService'
import { getServerT, getServerLocale } from '@/lib/i18n-server'
import { alternateLanguages, translate } from '@/lib/i18n'
import { OG_LOCALES } from '@/lib/metadata-i18n'
import { CLASSICS_AUTHOR_EMAIL } from '@/lib/classics'

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getServerLocale()
  const title = translate(locale, 'classics.title')
  const description = translate(locale, 'classics.intro')
  return {
    title,
    description,
    alternates: { canonical: 'https://chapturs.com/classics', languages: alternateLanguages('/classics') },
    openGraph: { title, description, url: 'https://chapturs.com/classics', locale: OG_LOCALES[locale] },
  }
}

export default async function ClassicsPage() {
  const t = await getServerT()

  const works = await prisma.work.findMany({
    where: { status: { not: 'draft' }, author: { user: { email: CLASSICS_AUTHOR_EMAIL } } },
    orderBy: { title: 'asc' },
    select: {
      id: true,
      title: true,
      description: true,
      coverImage: true,
      genres: true,
      _count: { select: { sections: { where: { status: 'published' } } } },
    },
  })

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      <div className="mx-auto max-w-5xl px-6 pt-14 pb-20">
        <p className="text-xs font-semibold uppercase tracking-widest text-indigo-400 mb-2">Chapturs</p>
        <h1 className="text-3xl md:text-4xl font-bold text-white mb-3">{t('classics.title')}</h1>
        <p className="text-gray-400 max-w-2xl leading-relaxed mb-8">{t('classics.intro')}</p>

        {works.length === 0 ? (
          <p className="text-gray-500 text-sm">—</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {works.map((w) => (
              <Link
                key={w.id}
                href={`/story/${w.id}`}
                className="group rounded-xl border border-gray-800 bg-gray-900 p-5 hover:border-indigo-600 transition-colors flex flex-col"
              >
                <h2 className="text-base font-bold text-gray-100 group-hover:text-indigo-300 transition-colors mb-1">
                  {w.title}
                </h2>
                {w.description && (
                  <p className="text-xs text-gray-400 leading-relaxed line-clamp-3 mb-3">{w.description}</p>
                )}
                <p className="mt-auto text-xs text-gray-500">
                  {w._count.sections} {w._count.sections === 1 ? 'chapter' : 'chapters'}
                </p>
              </Link>
            ))}
          </div>
        )}

        <div className="mt-10">
          <Link
            href="/browse"
            className="inline-block px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-sm transition-colors"
          >
            {t('classics.browseOriginals')}
          </Link>
        </div>
      </div>
    </div>
  )
}
