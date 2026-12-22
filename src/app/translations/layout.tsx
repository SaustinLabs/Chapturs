import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: { absolute: 'Translation Hub | Chapturs' },
  description: 'Discover translated webnovels and the translators behind them on Chapturs.',
  alternates: { canonical: 'https://chapturs.com/translations' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
