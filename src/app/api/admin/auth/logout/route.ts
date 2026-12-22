export const runtime = 'nodejs'

import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { ADMIN_SESSION_COOKIE, revokeAdminSessionToken } from '@/lib/admin/security'

/** POST /api/admin/auth/logout — revokes the current admin session and clears the cookie. */
export async function POST(_req: NextRequest) {
  const store = await cookies()
  const token = store.get(ADMIN_SESSION_COOKIE)?.value
  await revokeAdminSessionToken(token)
  const res = NextResponse.json({ ok: true })
  res.cookies.set(ADMIN_SESSION_COOKIE, '', { httpOnly: true, path: '/', maxAge: 0 })
  return res
}
