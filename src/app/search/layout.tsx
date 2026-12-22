import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Search',
  description: 'Find webnovels, writers and translators on Chapturs.',
  alternates: { canonical: 'https://chapturs.com/search' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
