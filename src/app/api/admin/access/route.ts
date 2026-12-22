export const runtime = 'nodejs'

import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'
import { prisma } from '@/lib/database/PrismaService'
import { denyUnlessOwnerAdmin, denyUnlessVerifiedAdmin } from '@/lib/admin/guard'
import { getAdminOwnerEmail, isOwnerEmail, normalizeEmail, revokeAllAdminSessions } from '@/lib/admin/security'

/**
 * GET /api/admin/access — list whitelisted admin emails + the owner email.
 * Any verified admin can view; only the owner can mutate (POST/DELETE).
 */
export async function GET() {
  const denied = await denyUnlessVerifiedAdmin()
  if (denied) return denied

  const rows = await prisma.adminAccess.findMany({
    orderBy: { createdAt: 'asc' },
    select: { id: true, email: true, note: true, addedBy: true, createdAt: true, lastLoginAt: true },
  })
  const session = await auth()
  return NextResponse.json({
    owner: getAdminOwnerEmail(),
    canManage: isOwnerEmail(session?.user?.email),
    entries: rows.map((r) => ({
      ...r,
      isOwner: isOwnerEmail(r.email),
    })),
  })
}

/**
 * POST /api/admin/access — whitelist an email for admin panel access.
 * Body: { email: string, note?: string } — owner only.
 * Grants the user the admin role if the account exists.
 */
export async function POST(req: NextRequest) {
  const denied = await denyUnlessOwnerAdmin()
  if (denied) return denied

  let body: { email?: string; note?: string }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 })
  }

  const email = normalizeEmail(body.email)
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 })
  }
  if (isOwnerEmail(email)) {
    return NextResponse.json({ error: 'That is the owner account — always allowed.' }, { status: 400 })
  }

  const session = await auth()
  const addedBy = normalizeEmail(session?.user?.email) || null

  const existing = await prisma.adminAccess.findUnique({ where: { email } })
  if (existing) {
    return NextResponse.json({ error: 'That email is already whitelisted.' }, { status: 409 })
  }

  await prisma.adminAccess.create({
    data: { email, note: body.note?.trim()?.slice(0, 200) || null, addedBy },
  })

  // Give the account the admin role now if it exists; otherwise the sign-in
  // callback promotes it the first time they log in.
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true, role: true } })
  if (user && user.role !== 'admin' && user.role !== 'superadmin') {
    await prisma.user.update({ where: { id: user.id }, data: { role: 'admin' } })
  }

  // Revoke any existing admin sessions for this email — they must verify with
  // an emailed code again.
  await revokeAllAdminSessions(email)

  return NextResponse.json({ ok: true, email, userExists: !!user })
}

/**
 * DELETE /api/admin/access?email=... — remove a whitelisted email (owner only).
 * Demotes the account back to 'user' and kills its admin sessions.
 */
export async function DELETE(req: NextRequest) {
  const denied = await denyUnlessOwnerAdmin()
  if (denied) return denied

  const email = normalizeEmail(req.nextUrl.searchParams.get('email'))
  if (!email) return NextResponse.json({ error: 'email required' }, { status: 400 })
  if (isOwnerEmail(email)) {
    return NextResponse.json({ error: 'The owner account cannot be removed.' }, { status: 400 })
  }

  await prisma.adminAccess.deleteMany({ where: { email } })
  await prisma.user.updateMany({ where: { email, role: 'admin' }, data: { role: 'user' } })
  await revokeAllAdminSessions(email)

  return NextResponse.json({ ok: true })
}
