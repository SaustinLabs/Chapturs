export const runtime = 'nodejs'

import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'
import { prisma } from '@/lib/database/PrismaService'
import {
  ADMIN_SESSION_COOKIE,
  ADMIN_SESSION_TTL_MS,
  createAdminSession,
  getRequestIp,
  isAdminAllowed,
  isWhitelistedAdmin,
  normalizeEmail,
  verifyAdminOtp,
} from '@/lib/admin/security'

/**
 * POST /api/admin/auth/verify
 * Body: { code: string } — exchanges a valid emailed code for an admin session cookie.
 */
export async function POST(req: NextRequest) {
  const session = await auth()
  const email = normalizeEmail(session?.user?.email)
  if (!session?.user?.id || !email) {
    return NextResponse.json({ error: 'Sign in first.' }, { status: 401 })
  }
  if (!(await isWhitelistedAdmin(email)) || !(await isAdminAllowed(email))) {
    return NextResponse.json({ error: 'This account is not an admin.' }, { status: 403 })
  }

  let body: { code?: string }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 })
  }

  const result = await verifyAdminOtp(email, String(body.code ?? ''))
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 400 })
  }

  const { token, expiresAt } = await createAdminSession(email, req)

  // Audit trail: record when this admin last verified.
  await prisma.adminAccess
    .update({ where: { email }, data: { lastLoginAt: new Date() } })
    .catch(() => {})

  const res = NextResponse.json({ ok: true, expiresAt: expiresAt.toISOString() })
  res.cookies.set(ADMIN_SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: Math.floor(ADMIN_SESSION_TTL_MS / 1000),
  })
  return res
}
