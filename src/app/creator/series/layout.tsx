import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Series',
  description: 'Manage your story series on Chapturs.',
  robots: { index: false, follow: false },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
