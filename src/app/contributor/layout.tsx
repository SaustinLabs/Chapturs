import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Contributor Hub',
  description: 'Translate and contribute on Chapturs.',
  robots: { index: false, follow: false },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
