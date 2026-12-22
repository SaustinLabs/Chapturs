import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: { absolute: 'Sign In | Chapturs' },
  description: 'Sign in to Chapturs with Google.',
  robots: { index: false, follow: false },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
