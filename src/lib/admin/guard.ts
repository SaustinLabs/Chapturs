import { NextResponse } from 'next/server'
import { auth } from '@/auth'
import { hasValidAdminSession, isAdminAllowed, isOwnerEmail, normalizeEmail } from './security'

export interface AdminGate {
  authenticated: boolean
  email: string | null
  allowed: boolean
  verified: boolean
}

/** Full server-side admin gate check (DB fresh — not just the JWT role). */
export async function getAdminGate(): Promise<AdminGate> {
  const session = await auth()
  const email = normalizeEmail(session?.user?.email)
  if (!session?.user?.id || !email) {
    return { authenticated: false, email: null, allowed: false, verified: false }
  }
  const allowed = await isAdminAllowed(email)
  if (!allowed) return { authenticated: true, email, allowed: false, verified: false }
  const verified = await hasValidAdminSession(email)
  return { authenticated: true, email, allowed: true, verified }
}

export async function isOwnerSession(): Promise<boolean> {
  const session = await auth()
  return isOwnerEmail(session?.user?.email)
}

/**
 * Guard for /api/admin/* route handlers:
 * returns a NextResponse to short-circuit when the caller is not a verified,
 * whitelisted admin; otherwise null.
 */
export async function denyUnlessVerifiedAdmin(): Promise<NextResponse | null> {
  const gate = await getAdminGate()
  if (!gate.authenticated) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  if (!gate.allowed) {
    return NextResponse.json({ error: 'Forbidden — admin access is whitelist-only.' }, { status: 403 })
  }
  if (!gate.verified) {
    return NextResponse.json(
      { error: 'Admin verification required. Enter the code emailed to you at /admin/verify.', code: 'ADMIN_2FA_REQUIRED' },
      { status: 403 }
    )
  }
  return null
}

/** Stricter: only the owner (ADMIN_EMAIL) may call — whitelist management. */
export async function denyUnlessOwnerAdmin(): Promise<NextResponse | null> {
  const denied = await denyUnlessVerifiedAdmin()
  if (denied) return denied
  if (!(await isOwnerSession())) {
    return NextResponse.json({ error: 'Only the site owner can do that.' }, { status: 403 })
  }
  return null
}
