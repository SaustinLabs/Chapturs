import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Creator Settings',
  description: 'Creator settings on Chapturs.',
  robots: { index: false, follow: false },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
