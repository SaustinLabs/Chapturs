'use client'

// DEPRECATED: the app chrome now lives in <AppShell> (rendered once from the
// root layout so the sidebar persists across client-side navigation).
// <AppLayout> is kept as a transparent passthrough so existing page wrappers
// don't need editing; new pages don't need to wrap at all.
import { useHub } from './AppShell'

export { useHub }

export default function AppLayout({ children }: { children?: React.ReactNode }) {
  return <>{children}</>
}
