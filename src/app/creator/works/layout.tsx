import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: { absolute: 'Manage Stories | Chapturs' },
  description: 'Manage your stories and chapters on Chapturs.',
  robots: { index: false, follow: false },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
