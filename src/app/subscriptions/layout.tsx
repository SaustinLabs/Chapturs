import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: { absolute: 'Your Subscriptions | Chapturs' },
  description: 'Creators and stories you follow on Chapturs.',
  robots: { index: false, follow: false },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
