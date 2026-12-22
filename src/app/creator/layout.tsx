import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: { absolute: 'Creator Studio | Chapturs' },
  description: 'Write, publish and grow your webnovel on Chapturs.',
  robots: { index: false, follow: false },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
