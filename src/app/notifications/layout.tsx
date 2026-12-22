import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: { absolute: 'Notifications | Chapturs' },
  description: 'Your Chapturs notifications.',
  robots: { index: false, follow: false },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
