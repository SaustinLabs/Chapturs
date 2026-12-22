import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Creator Dashboard',
  description: 'Your Chapturs creator dashboard.',
  robots: { index: false, follow: false },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
