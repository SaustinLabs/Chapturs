export const runtime = 'nodejs'

import { NextResponse } from 'next/server'
import { getAdminGate } from '@/lib/admin/guard'
import { maskEmail } from '@/lib/admin/security'

/** GET /api/admin/auth/status — who am I / am I allowed / am I 2FA-verified. */
export async function GET() {
  const gate = await getAdminGate()
  return NextResponse.json({
    authenticated: gate.authenticated,
    allowed: gate.allowed,
    verified: gate.verified,
    email: gate.email ? maskEmail(gate.email) : null,
  })
}
