import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: { absolute: 'Creator Dashboard | Chapturs' },
  description: 'Your Chapturs creator dashboard.',
  robots: { index: false, follow: false },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
