import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Your Subscriptions',
  description: 'Creators and stories you follow on Chapturs.',
  robots: { index: false, follow: false },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
