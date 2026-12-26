import type { Metadata } from 'next'
import Link from 'next/link'
import { prisma } from '@/lib/database/PrismaService'
import { getServerT, getServerLocale } from '@/lib/i18n-server'
import { alternateLanguages, translate } from '@/lib/i18n'
import { OG_LOCALES } from '@/lib/metadata-i18n'

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getServerLocale()
  const title = `${translate(locale, 'wv.title')} — Chapturs`
  const description = translate(locale, 'wv.intro')
  return {
    title,
    description,
    alternates: { canonical: 'https://chapturs.com/worlds', languages: alternateLanguages('/worlds') },
    openGraph: { title, description, url: 'https://chapturs.com/worlds', locale: OG_LOCALES[locale] },
  }
}

export default async function WorldsIndexPage() {
  const t = await getServerT()

  const worlds = await prisma.livingWorld.findMany({
    where: { status: 'active' },
    orderBy: { createdAt: 'desc' },
    take: 50,
    select: {
      id: true,
      slug: true,
      title: true,
      description: true,
      coverImage: true,
      _count: { select: { works: true, canonEntries: true, characters: true, councilMembers: true } },
      founder: { select: { username: true, displayName: true } },
    },
  })

  const pillars = [
    { title: t('wv.p1t'), body: t('wv.p1d') },
    { title: t('wv.p2t'), body: t('wv.p2d') },
    { title: t('wv.p3t'), body: t('wv.p3d') },
  ]

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      {/* Hero */}
      <div
        className="relative"
        style={{ background: 'linear-gradient(to bottom, #1e1b4b 0%, #111827 55%, #030712 100%)' }}
      >
        <div className="mx-auto max-w-5xl px-6 pt-16 pb-14">
          <p className="text-xs font-semibold uppercase tracking-widest text-indigo-400 mb-3">{t('wv.badge')}</p>
          <h1 className="text-4xl md:text-5xl font-bold text-white mb-5 max-w-3xl leading-tight">{t('wv.title')}</h1>
          <p className="text-lg text-gray-300 max-w-2xl leading-relaxed">{t('wv.intro')}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a
              href="#worlds"
              className="px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-sm transition-colors"
            >
              {t('wv.browseWorlds')}
            </a>
            <Link
              href="/creator/living-world"
              className="px-5 py-2.5 rounded-lg bg-gray-800 hover:bg-gray-700 border border-gray-700 text-gray-200 font-medium text-sm transition-colors"
            >
              {t('wv.myWorldsTitle')}
            </Link>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-5xl px-6 py-12 space-y-16">
        {/* Pillars */}
        <section>
          <h2 className="text-xl font-bold text-white mb-6">{t('wv.howItWorks')}</h2>
          <div className="grid md:grid-cols-3 gap-5">
            {pillars.map((p) => (
              <div key={p.title} className="rounded-xl border border-gray-800 bg-gray-900 p-6">
                <h3 className="text-sm font-semibold uppercase tracking-wider text-indigo-400 mb-3">{p.title}</h3>
                <p className="text-sm text-gray-300 leading-relaxed">{p.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Worlds list */}
        <section id="worlds" className="scroll-mt-8">
          <h2 className="text-xl font-bold text-white mb-6">{t('wv.browseWorlds')}</h2>
          {worlds.length === 0 ? (
            <div className="rounded-xl border border-dashed border-gray-800 bg-gray-900/50 p-10 text-center">
              <h3 className="text-lg font-semibold text-gray-200 mb-2">{t('wv.noWorldsTitle')}</h3>
              <p className="text-sm text-gray-400 max-w-lg mx-auto leading-relaxed">{t('wv.noWorldsBody')}</p>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 gap-5">
              {worlds.map((w) => (
                <Link
                  key={w.id}
                  href={`/worlds/${w.slug}`}
                  className="group rounded-xl border border-gray-800 bg-gray-900 overflow-hidden hover:border-indigo-600 transition-colors flex flex-col"
                >
                  <div
                    className="h-32 bg-gradient-to-br from-indigo-950 via-gray-900 to-purple-950"
                    style={w.coverImage ? { backgroundImage: `url(${w.coverImage})`, backgroundSize: 'cover', backgroundPosition: 'center' } : undefined}
                  />
                  <div className="p-5 flex-1 flex flex-col">
                    <h3 className="text-lg font-bold text-white group-hover:text-indigo-300 transition-colors mb-1">{w.title}</h3>
                    {w.description && <p className="text-sm text-gray-400 leading-relaxed line-clamp-3 mb-3">{w.description}</p>}
                    <div className="mt-auto flex flex-wrap gap-3 text-xs text-gray-500">
                      <span>{t('wv.stories', { n: w._count.works })}</span>
                      <span>·</span>
                      <span>{t('world.canonEntriesCount', { n: w._count.canonEntries })}</span>
                      <span>·</span>
                      <span>{t('world.foundedBy', { n: w.founder.displayName ?? w.founder.username })}</span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
