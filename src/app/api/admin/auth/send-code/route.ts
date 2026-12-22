export const runtime = 'nodejs'

import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'
import { sendAdminVerificationCode } from '@/lib/email'
import {
  getRequestIp,
  isAdminAllowed,
  isWhitelistedAdmin,
  issueAdminOtp,
  maskEmail,
  normalizeEmail,
} from '@/lib/admin/security'

/**
 * POST /api/admin/auth/send-code
 * Emails a 6-digit admin verification code to the signed-in, whitelisted admin.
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

  const issued = await issueAdminOtp(email, getRequestIp(req))
  if (issued.throttled) {
    return NextResponse.json(
      { error: 'A code was just sent — wait a moment before requesting another.', retryAfterMs: issued.retryAfterMs },
      { status: 429 }
    )
  }

  const sent = await sendAdminVerificationCode({ to: email, code: issued.code })
  if (!sent) {
    return NextResponse.json({ error: 'Could not send the email. Try again shortly.' }, { status: 502 })
  }

  return NextResponse.json({ ok: true, sentTo: maskEmail(email), expiresInMinutes: 10 })
}
