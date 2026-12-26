import { Metadata } from 'next'
import { getServerT } from '@/lib/i18n-server'
import { alternateLanguages, translate } from '@/lib/i18n'
import { getServerLocale } from '@/lib/i18n-server'
import { OG_LOCALES } from '@/lib/metadata-i18n'

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getServerLocale()
  return {
    title: translate(locale, 'meta.about.title'),
    description: translate(locale, 'meta.about.description'),
    alternates: { canonical: 'https://chapturs.com/about', languages: alternateLanguages('/about') },
    openGraph: {
      title: translate(locale, 'meta.about.title'),
      description: translate(locale, 'meta.about.description'),
      url: 'https://chapturs.com/about',
      locale: OG_LOCALES[locale],
    },
  }
}

export default async function About() {
  const t = await getServerT()
  return (
    <div className="max-w-4xl mx-auto px-4 py-12 prose dark:prose-invert">
      <h1>{t('hero.about')}</h1>
      
      <h2>{t('pages.about.mission')}</h2>
      <p>
        {t('pages.about.missionBody')}
      </p>

      <h2>{t('pages.about.forReaders')}</h2>
      <p>
        {t('pages.about.forReadersBody')}
      </p>

      <h2>{t('pages.about.forCreators')}</h2>
      <p>
        {t('pages.about.forCreatorsBody')}
      </p>

      <h2>{t('pages.about.values')}</h2>
      <ul>
        <li><strong>{t('pages.about.v1Title')}</strong> {t('pages.about.v1Body')}</li>
        <li><strong>{t('pages.about.v2Title')}</strong> {t('pages.about.v2Body')}</li>
        <li><strong>{t('pages.about.v3Title')}</strong> {t('pages.about.v3Body')}</li>
        <li><strong>{t('pages.about.v4Title')}</strong> {t('pages.about.v4Body')}</li>
      </ul>

      <h2>{t('pages.about.contact')}</h2>
      <p>
        {t('pages.about.contactPre')}<a href="/contact">{t('pages.about.contactLink')}</a>{t('pages.about.contactPost')}
      </p>
    </div>
  )
}
