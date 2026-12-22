import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: { absolute: 'New Story | Chapturs' },
  description: 'Start a new story on Chapturs.',
  robots: { index: false, follow: false },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
