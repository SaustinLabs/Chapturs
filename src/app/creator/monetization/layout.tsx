import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: { absolute: 'Monetization | Chapturs' },
  description: 'Monetization and payouts for Chapturs creators.',
  robots: { index: false, follow: false },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
