import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: { absolute: 'Story Editor | Chapturs' },
  description: 'The Chapturs story editor.',
  robots: { index: false, follow: false },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
