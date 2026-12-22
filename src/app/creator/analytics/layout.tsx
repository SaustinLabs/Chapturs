import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: { absolute: 'Analytics | Chapturs' },
  description: 'Analytics for your Chapturs stories.',
  robots: { index: false, follow: false },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
