import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import { getAdminGate } from '@/lib/admin/guard'

/**
 * Server-side gate for every /admin page:
 *  1. must be signed in
 *  2. email must be the owner (ADMIN_EMAIL) or on the admin whitelist, and the
 *     account must hold the admin role in the DB
 *  3. must have a valid emailed-code 2FA session (cookie backed by the
 *     admin_sessions table) — otherwise redirected to /admin/verify
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const headersList = await headers()
  const pathname = headersList.get('x-pathname') ?? headersList.get('next-url') ?? ''
  const isVerifyRoute = pathname === '/admin/verify' || pathname.startsWith('/admin/verify/')

  const gate = await getAdminGate()

  if (!gate.authenticated) {
    redirect(`/auth/signin?callbackUrl=${encodeURIComponent(pathname || '/admin')}`)
  }

  if (!gate.allowed) {
    redirect('/')
  }

  if (isVerifyRoute) {
    return <>{children}</>
  }

  if (!gate.verified) {
    const next = pathname && pathname.startsWith('/admin') ? pathname : '/admin'
    redirect(`/admin/verify?next=${encodeURIComponent(next)}`)
  }

  return <>{children}</>
}
