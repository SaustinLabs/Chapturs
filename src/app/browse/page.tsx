import type { Metadata } from 'next'
import BrowsePageClient from '@/components/BrowsePageClient'
import { alternateLanguages, translate } from '@/lib/i18n'
import { getServerLocale } from '@/lib/i18n-server'
import { OG_LOCALES } from '@/lib/metadata-i18n'

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getServerLocale()
  return {
    title: translate(locale, 'meta.browse.title'),
    description: translate(locale, 'meta.browse.description'),
    alternates: {
      canonical: 'https://chapturs.com/browse',
      languages: alternateLanguages('/browse'),
    },
    openGraph: {
      title: translate(locale, 'meta.browse.ogTitle'),
      description: translate(locale, 'meta.browse.ogDescription'),
      url: 'https://chapturs.com/browse',
      locale: OG_LOCALES[locale],
    },
  }
}

export default function BrowsePage() {
  return <BrowsePageClient />
}
