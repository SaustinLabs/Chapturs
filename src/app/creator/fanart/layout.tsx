import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: { absolute: 'Fanart | Chapturs' },
  description: 'Fan-art submissions for your stories on Chapturs.',
  robots: { index: false, follow: false },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
