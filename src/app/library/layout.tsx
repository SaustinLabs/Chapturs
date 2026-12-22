import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: { absolute: 'Your Library | Chapturs' },
  description: 'Your bookmarked stories, subscriptions and reading list on Chapturs.',
  robots: { index: false, follow: false },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
