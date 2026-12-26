import type { Metadata } from 'next'
import { alternateLanguages } from '@/lib/i18n'

export const metadata: Metadata = {
  title: { absolute: 'Search | Chapturs' },
  description: 'Find webnovels, writers and translators on Chapturs.',
  alternates: { canonical: 'https://chapturs.com/search', languages: alternateLanguages('/search') },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
