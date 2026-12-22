import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Reader',
  description: 'Reader settings and reading stats on Chapturs.',
  robots: { index: false, follow: false },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
