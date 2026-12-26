import type { Metadata } from 'next'
import { alternateLanguages, translate } from '@/lib/i18n'
import { getServerLocale } from '@/lib/i18n-server'
import { OG_LOCALES } from '@/lib/metadata-i18n'
import AppLayout from '@/components/AppLayout'
import { getServerT } from '@/lib/i18n-server'
import type { TranslationKey } from '@/lib/i18n'
import fs from 'fs'
import path from 'path'
import {
  SparklesIcon,
  GlobeAltIcon,
  SpeakerWaveIcon,
  BookmarkIcon,
  BellIcon,
  ChatBubbleLeftRightIcon,
  PencilSquareIcon,
  BookOpenIcon,
  UsersIcon,
  ChartBarIcon,
  PhotoIcon,
  StarIcon,
  AdjustmentsHorizontalIcon,
  FaceSmileIcon,
  DocumentTextIcon,
} from '@heroicons/react/24/outline'

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getServerLocale()
  // the dictionary value already ends in '| Chapturs' and the root layout
  // template appends '| Chapturs' again — strip it here.
  const pageTitle = translate(locale, 'meta.features.title').replace(/ \| Chapturs$/, '')
  return {
    title: pageTitle,
    description: translate(locale, 'meta.features.description'),
    alternates: { canonical: 'https://chapturs.com/features', languages: alternateLanguages('/features') },
    openGraph: {
      title: translate(locale, 'meta.features.title'),
      description: translate(locale, 'meta.features.description'),
      url: 'https://chapturs.com/features',
      locale: OG_LOCALES[locale],
    },
  }
}

interface FeatureCardProps {
  icon: React.ReactNode
  title: string
  description: string
  badge?: string
}

function FeatureCard({ icon, title, description, badge }: FeatureCardProps) {
  return (
    <div className="relative bg-gray-800 border border-gray-700 rounded-xl p-5 flex flex-col gap-3 hover:border-gray-500 transition-colors">
      {badge && (
        <span className="absolute top-4 right-4 text-xs font-semibold px-2 py-0.5 bg-blue-900/60 text-blue-300 rounded-full border border-blue-700">
          {badge}
        </span>
      )}
      <div className="w-9 h-9 rounded-lg bg-gray-700 flex items-center justify-center text-blue-400 shrink-0">
        {icon}
      </div>
      <div>
        <h3 className="font-semibold text-gray-100 mb-1">{title}</h3>
        <p className="text-sm text-gray-500 leading-relaxed dark:text-gray-400">{description}</p>
      </div>
    </div>
  )
}

interface SectionProps {
  id: string
  eyebrow: string
  heading: string
  subheading: string
  children: React.ReactNode
  accent?: string
}

function Section({ id, eyebrow, heading, subheading, children, accent = 'text-blue-400' }: SectionProps) {
  return (
    <section id={id} className="py-16 scroll-mt-8">
      <div className="mb-10">
        <p className={`text-sm font-semibold uppercase tracking-widest mb-2 ${accent}`}>{eyebrow}</p>
        <h2 className="text-2xl md:text-3xl font-bold text-gray-100 mb-3">{heading}</h2>
        <p className="text-gray-500 max-w-2xl dark:text-gray-400">{subheading}</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {children}
      </div>
    </section>
  )
}

interface ShowcaseItem {
  file: string
  key: string
}

const SHOWCASE_ITEMS: ShowcaseItem[] = [
  { file: 'reader.png',           key: 'sc1' },
  { file: 'glossary.png',         key: 'sc2' },
  { file: 'featured-comments.png',key: 'sc3' },
  { file: 'creator-profile.png',  key: 'sc4' },
  { file: 'analytics.png',        key: 'sc5' },
  { file: 'rating.png',           key: 'sc6' },
]

async function ShowcaseSection({ availableFiles }: { availableFiles: Set<string> }) {
  const t = await getServerT()
  const visibleItems = SHOWCASE_ITEMS.filter(item => availableFiles.has(item.file))
  if (visibleItems.length === 0) return null

  return (
    <section className="py-16 border-b border-gray-700">
      <div className="mb-8">
        <p className="text-sm font-semibold uppercase tracking-widest mb-2 text-blue-400">{t('pages.features.seeIt')}</p>
        <h2 className="text-2xl md:text-3xl font-bold text-gray-100 mb-3">{t('pages.features.screenshots')}</h2>
        <p className="text-gray-500 max-w-2xl dark:text-gray-400">{t('pages.features.screenshotsSub')}</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {visibleItems.map(item => (
          <div key={item.file} className="group rounded-xl overflow-hidden border border-gray-700 bg-gray-800 hover:border-gray-500 transition-colors">
            <div className="aspect-[16/10] bg-gray-900 overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/screenshots/${item.file}`}
                alt={t(`pages.features.${item.key}l` as TranslationKey)}
                className="w-full h-full object-cover object-top group-hover:scale-[1.02] transition-transform duration-300"
              />
            </div>
            <div className="p-4">
              <p className="font-semibold text-gray-100 text-sm mb-1">{t(`pages.features.${item.key}l` as TranslationKey)}</p>
              <p className="text-xs text-gray-500 leading-relaxed dark:text-gray-400">{t(`pages.features.${item.key}c` as TranslationKey)}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

export default async function FeaturesPage() {
  const t = await getServerT()
  // Detect which screenshots are present at build/request time
  const screenshotsDir = path.join(process.cwd(), 'public', 'screenshots')
  let availableFiles = new Set<string>()
  try {
    const files = fs.readdirSync(screenshotsDir)
    availableFiles = new Set(files)
  } catch {
    // Directory doesn't exist yet — that's fine, showcase section won't render
  }

  return (
    <AppLayout>
      <div className="max-w-5xl mx-auto px-4 py-12">

        {/* Hero */}
        <div className="pb-12 border-b border-gray-700">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-blue-900/30 border border-blue-800 rounded-full text-blue-300 text-xs font-medium mb-5">
            <SparklesIcon className="w-3.5 h-3.5" />
            {t('pages.features.badge')}
          </div>
          <h1 className="text-3xl md:text-4xl font-bold text-gray-100 mb-4">
            {t('pages.features.title')}
          </h1>
          <p className="text-gray-500 max-w-2xl text-lg leading-relaxed dark:text-gray-400">
            {t('pages.features.intro')}
          </p>
          <p className="text-sm text-gray-500 mt-3 max-w-2xl dark:text-gray-400">
            {t('pages.features.statusNote')}
          </p>

          {/* Jump links */}
          <div className="flex flex-wrap gap-3 mt-6">
            {['Readers', 'Creators', 'Community'].map(label => (
              <a
                key={label}
                href={`#${label.toLowerCase()}`}
                className="px-4 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-gray-300 hover:text-white hover:border-gray-500 transition-colors"
              >
                {t(`pages.features.jump${label}` as TranslationKey)}
              </a>
            ))}
          </div>
        </div>

        {/* ── HIGHLIGHTS ──────────────────────────────── */}
        <section className="py-12 border-b border-gray-700">
          <div className="mb-8">
            <p className="text-sm font-semibold uppercase tracking-widest mb-2 text-emerald-400">{t('wv.highlightsEyebrow')}</p>
            <h2 className="text-2xl md:text-3xl font-bold text-gray-100 mb-3">{t('wv.highlightsTitle')}</h2>
            <p className="text-gray-500 max-w-2xl dark:text-gray-400">{t('wv.highlightsSub')}</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FeatureCard
              icon={<GlobeAltIcon className="w-5 h-5" />}
              title={t('wv.featureImportTitle')}
              description={t('wv.featureImportDesc')}
              badge={t('pages.features.badgeNew')}
            />
            <FeatureCard
              icon={<DocumentTextIcon className="w-5 h-5" />}
              title={t('wv.featureUploadTitle')}
              description={t('wv.featureUploadDesc')}
            />
            <FeatureCard
              icon={<GlobeAltIcon className="w-5 h-5" />}
              title={t('wv.featureTranslateTitle')}
              description={t('wv.featureTranslateDesc')}
            />
            <FeatureCard
              icon={<SparklesIcon className="w-5 h-5" />}
              title={t('wv.featureLivingTitle')}
              description={t('wv.featureLivingDesc')}
              badge={t('pages.features.badgeNew')}
            />
          </div>
        </section>

        {/* ── LIVING WORLDS BAND ───────────────────────── */}
        <section className="py-12 border-b border-gray-700">
          <div className="rounded-2xl border border-indigo-800 bg-gradient-to-br from-indigo-950 via-gray-900 to-gray-900 p-8">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-indigo-900/50 border border-indigo-700 rounded-full text-indigo-300 text-xs font-medium mb-4">
              <SparklesIcon className="w-3.5 h-3.5" />
              {t('wv.badge')}
            </div>
            <h2 className="text-2xl md:text-3xl font-bold text-white mb-3 max-w-2xl">{t('wv.title')}</h2>
            <p className="text-gray-300 max-w-2xl leading-relaxed mb-6">{t('wv.intro')}</p>
            <div className="flex flex-wrap gap-3">
              <a
                href="/worlds"
                className="px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-sm transition-colors"
              >
                {t('wv.browseWorlds')}
              </a>
              <a
                href="/worlds"
                className="px-5 py-2.5 rounded-lg bg-gray-800 hover:bg-gray-700 border border-gray-700 text-gray-200 font-medium text-sm transition-colors"
              >
                {t('wv.requestJoin')}
              </a>
            </div>
          </div>
        </section>

        {/* ── SCREENSHOTS (only renders when files are present) ─────── */}
        <ShowcaseSection availableFiles={availableFiles} />

        {/* ── READERS ───────────────────────────────────────────── */}
        <Section
          id="readers"
          eyebrow={t('pages.features.jumpReaders')}
          heading={t('pages.features.readersHeading')}
          subheading={t('pages.features.readersSub')}
          accent="text-violet-400"
        >
          <FeatureCard
            icon={<SparklesIcon className="w-5 h-5" />}
            title={t('pages.features.r1t')}
            description={t('pages.features.r1d')}
          />
          <FeatureCard
            icon={<FaceSmileIcon className="w-5 h-5" />}
            title={t('pages.features.r2t')}
            description={t('pages.features.r2d')}
          />
          <FeatureCard
            icon={<AdjustmentsHorizontalIcon className="w-5 h-5" />}
            title={t('pages.features.r3t')}
            description={t('pages.features.r3d')}
          />
          <FeatureCard
            icon={<GlobeAltIcon className="w-5 h-5" />}
            title={t('pages.features.r4t')}
            description={t('pages.features.r4d')}
          />
          <FeatureCard
            icon={<SpeakerWaveIcon className="w-5 h-5" />}
            title={t('pages.features.r5t')}
            description={t('pages.features.r5d')}
          />
          <FeatureCard
            icon={<BookmarkIcon className="w-5 h-5" />}
            title={t('pages.features.r6t')}
            description={t('pages.features.r6d')}
          />
          <FeatureCard
            icon={<BellIcon className="w-5 h-5" />}
            title={t('pages.features.r7t')}
            description={t('pages.features.r7d')}
          />
          <FeatureCard
            icon={<ChatBubbleLeftRightIcon className="w-5 h-5" />}
            title={t('pages.features.r8t')}
            description={t('pages.features.r8d')}
          />
        </Section>

        <div className="border-t border-gray-700" />

        {/* ── CREATORS ──────────────────────────────────────────── */}
        <Section
          id="creators"
          eyebrow={t('pages.features.jumpCreators')}
          heading={t('pages.features.creatorsHeading')}
          subheading={t('pages.features.creatorsSub')}
          accent="text-emerald-400"
        >
          <FeatureCard
            icon={<PencilSquareIcon className="w-5 h-5" />}
            title={t('pages.features.c1t')}
            description={t('pages.features.c1d')}
          />
          <FeatureCard
            icon={<AdjustmentsHorizontalIcon className="w-5 h-5" />}
            title={t('pages.features.c2t')}
            description={t('pages.features.c2d')}
          />
          <FeatureCard
            icon={<BookOpenIcon className="w-5 h-5" />}
            title={t('pages.features.c3t')}
            description={t('pages.features.c3d')}
          />
          <FeatureCard
            icon={<UsersIcon className="w-5 h-5" />}
            title={t('pages.features.c4t')}
            description={t('pages.features.c4d')}
          />
          <FeatureCard
            icon={<SparklesIcon className="w-5 h-5" />}
            title={t('pages.features.c5t')}
            description={t('pages.features.c5d')}
          />
          <FeatureCard
            icon={<StarIcon className="w-5 h-5" />}
            title={t('pages.features.c6t')}
            description={t('pages.features.c6d')}
          />
          <FeatureCard
            icon={<DocumentTextIcon className="w-5 h-5" />}
            title={t('pages.features.c7t')}
            description={t('pages.features.c7d')}
          />
          <FeatureCard
            icon={<DocumentTextIcon className="w-5 h-5" />}
            title={t('pages.features.c8t')}
            description={t('pages.features.c8d')}
            badge={t('pages.features.badgeInProgress')}
          />
          <FeatureCard
            icon={<DocumentTextIcon className="w-5 h-5" />}
            title={t('pages.features.c9t')}
            description={t('pages.features.c9d')}
            badge={t('pages.features.badgeNew')}
          />
          <FeatureCard
            icon={<ChartBarIcon className="w-5 h-5" />}
            title={t('pages.features.c10t')}
            description={t('pages.features.c10d')}
          />
          <FeatureCard
            icon={<ChartBarIcon className="w-5 h-5" />}
            title={t('pages.features.c11t')}
            description={t('pages.features.c11d')}
            badge={t('pages.features.badgeInProgress')}
          />
          <FeatureCard
            icon={<PhotoIcon className="w-5 h-5" />}
            title={t('pages.features.c12t')}
            description={t('pages.features.c12d')}
          />
        </Section>

        <div className="border-t border-gray-700" />

        {/* ── COMMUNITY ─────────────────────────────────────────── */}
        <Section
          id="community"
          eyebrow={t('pages.features.communityEyebrow')}
          heading={t('pages.features.communityHeading')}
          subheading={t('pages.features.communitySub')}
          accent="text-amber-400"
        >
          <FeatureCard
            icon={<GlobeAltIcon className="w-5 h-5" />}
            title={t('pages.features.m1t')}
            description={t('pages.features.m1d')}
          />
          <FeatureCard
            icon={<SpeakerWaveIcon className="w-5 h-5" />}
            title={t('pages.features.m2t')}
            description={t('pages.features.m2d')}
          />
          <FeatureCard
            icon={<PhotoIcon className="w-5 h-5" />}
            title={t('pages.features.m3t')}
            description={t('pages.features.m3d')}
          />
          <FeatureCard
            icon={<UsersIcon className="w-5 h-5" />}
            title={t('pages.features.m4t')}
            description={t('pages.features.m4d')}
            badge={t('pages.features.badgeNew')}
          />
          <FeatureCard
            icon={<StarIcon className="w-5 h-5" />}
            title={t('pages.features.m5t')}
            description={t('pages.features.m5d')}
          />
          <FeatureCard
            icon={<ChartBarIcon className="w-5 h-5" />}
            title={t('pages.features.m6t')}
            description={t('pages.features.m6d')}
          />
          <FeatureCard
            icon={<UsersIcon className="w-5 h-5" />}
            title={t('pages.features.m7t')}
            description={t('pages.features.m7d')}
          />
        </Section>

        {/* Footer CTA */}
        <div className="mt-4 py-12 border-t border-gray-700 text-center">
          <h2 className="text-xl font-semibold text-gray-100 mb-3">{t('pages.features.readyTitle')}</h2>
          <p className="text-gray-500 mb-6 dark:text-gray-400">{t('pages.features.readySub')}</p>
          <div className="flex justify-center gap-3 flex-wrap">
            <a
              href="/"
              className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition-colors"
            >
              {t('browse.title')}
            </a>
            <a
              href="/creator/upload"
              className="px-6 py-3 bg-gray-700 hover:bg-gray-600 text-gray-200 font-medium rounded-lg transition-colors"
            >
              {t('pages.features.startCreating')}
            </a>
          </div>
        </div>

      </div>
    </AppLayout>
  )
}
