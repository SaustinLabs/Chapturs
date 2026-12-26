import type { Metadata } from 'next'
import { alternateLanguages, translate } from '@/lib/i18n'
import { getServerLocale } from '@/lib/i18n-server'
import { OG_LOCALES } from '@/lib/metadata-i18n'

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getServerLocale()
  return {
    title: { absolute: translate(locale, 'meta.search.title') },
    description: translate(locale, 'meta.search.description'),
    alternates: { canonical: 'https://chapturs.com/search', languages: alternateLanguages('/search') },
    openGraph: {
      title: translate(locale, 'meta.search.title'),
      description: translate(locale, 'meta.search.description'),
      url: 'https://chapturs.com/search',
      locale: OG_LOCALES[locale],
    },
  }
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
