/**
 * Admin panel access control.
 *
 * Layers:
 *  1. Signed in (NextAuth session).
 *  2. Whitelisted: the account email is either ADMIN_EMAIL (owner) or listed in
 *     the `admin_access` table, AND the user's DB role is admin/superadmin.
 *  3. Emailed 2FA code: a 6-digit code is sent to the whitelisted address; on
 *     success an opaque session token is stored (hashed) in `admin_sessions`
 *     and set as an HttpOnly cookie. Admin pages / admin APIs require a valid,
 *     non-expired, non-revoked admin session.
 */
import crypto from 'crypto'
import { cookies } from 'next/headers'
import { NextRequest } from 'next/server'
import { prisma } from '@/lib/database/PrismaService'

export const ADMIN_SESSION_COOKIE = 'chapturs_admin_session'
export const ADMIN_SESSION_TTL_MS = 12 * 60 * 60 * 1000 // 12 hours
export const ADMIN_OTP_TTL_MS = 10 * 60 * 1000 // 10 minutes
export const ADMIN_OTP_RESEND_COOLDOWN_MS = 45 * 1000
export const ADMIN_OTP_MAX_ATTEMPTS = 5

export const normalizeEmail = (email: string | null | undefined) => (email ?? '').trim().toLowerCase()

export function getAdminOwnerEmail(): string {
  return normalizeEmail(process.env.ADMIN_EMAIL)
}

export function isOwnerEmail(email: string | null | undefined): boolean {
  const owner = getAdminOwnerEmail()
  return !!owner && normalizeEmail(email) === owner
}

/** Owner always allowed; otherwise an `admin_access` whitelist row must exist. */
export async function isWhitelistedAdmin(email: string | null | undefined): Promise<boolean> {
  const normalized = normalizeEmail(email)
  if (!normalized) return false
  if (isOwnerEmail(normalized)) return true
  const row = await prisma.adminAccess.findUnique({ where: { email: normalized }, select: { id: true } })
  return !!row
}

/** Whitelisted AND holding an admin role in the DB (fresh read, not the JWT). */
export async function isAdminAllowed(email: string | null | undefined): Promise<boolean> {
  const normalized = normalizeEmail(email)
  if (!normalized) return false
  if (!(await isWhitelistedAdmin(normalized))) return false
  const user = await prisma.user.findUnique({ where: { email: normalized }, select: { role: true } })
  return user?.role === 'admin' || user?.role === 'superadmin'
}

const sha256 = (value: string) => crypto.createHash('sha256').update(value).digest('hex')

export function getRequestIp(req: NextRequest | Request): string | null {
  const headers = req.headers
  return (
    headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    headers.get('x-real-ip') ||
    null
  )
}

// ── Admin sessions ──────────────────────────────────────────────────────────

export async function createAdminSession(email: string, req: NextRequest | Request): Promise<{ token: string; expiresAt: Date }> {
  const token = crypto.randomBytes(32).toString('hex')
  const expiresAt = new Date(Date.now() + ADMIN_SESSION_TTL_MS)
  await prisma.adminSession.create({
    data: {
      tokenHash: sha256(token),
      email: normalizeEmail(email),
      ip: getRequestIp(req),
      userAgent: req.headers.get('user-agent')?.slice(0, 300) ?? null,
      expiresAt,
    },
  })
  // Opportunistic cleanup of old rows for this email
  await prisma.adminSession
    .deleteMany({ where: { email: normalizeEmail(email), OR: [{ expiresAt: { lt: new Date() } }, { revokedAt: { not: null } }] } })
    .catch(() => {})
  return { token, expiresAt }
}

export async function validateAdminSessionToken(token: string | null | undefined, email?: string | null) {
  if (!token) return null
  const row = await prisma.adminSession.findUnique({
    where: { tokenHash: sha256(token) },
    select: { id: true, email: true, expiresAt: true, revokedAt: true },
  })
  if (!row || row.revokedAt || row.expiresAt.getTime() < Date.now()) return null
  if (email && row.email !== normalizeEmail(email)) return null
  return row
}

export async function revokeAdminSessionToken(token: string | null | undefined) {
  if (!token) return
  await prisma.adminSession
    .updateMany({ where: { tokenHash: sha256(token), revokedAt: null }, data: { revokedAt: new Date() } })
    .catch(() => {})
}

export async function revokeAllAdminSessions(email: string) {
  await prisma.adminSession
    .updateMany({ where: { email: normalizeEmail(email), revokedAt: null }, data: { revokedAt: new Date() } })
    .catch(() => {})
}

export async function hasValidAdminSession(email: string | null | undefined): Promise<boolean> {
  const normalized = normalizeEmail(email)
  if (!normalized) return false
  try {
    const store = await cookies()
    const token = store.get(ADMIN_SESSION_COOKIE)?.value
    const row = await validateAdminSessionToken(token, normalized)
    return !!row
  } catch {
    return false
  }
}

// ── Emailed one-time codes ──────────────────────────────────────────────────

const otpPepper = () => process.env.NEXTAUTH_SECRET ?? 'chapturs-admin-otp'

export const hashAdminOtp = (email: string, code: string) => sha256(`${normalizeEmail(email)}:${code}:${otpPepper()}`)

export function generateAdminOtp(): string {
  return String(crypto.randomInt(0, 1_000_000)).padStart(6, '0')
}

export async function issueAdminOtp(email: string, ip: string | null) {
  const normalized = normalizeEmail(email)
  const code = generateAdminOtp()
  // Throttle: a fresh code may not be requested more often than the cooldown.
  const latest = await prisma.adminOtpCode.findFirst({
    where: { email: normalized },
    orderBy: { createdAt: 'desc' },
    select: { createdAt: true },
  })
  if (latest && Date.now() - latest.createdAt.getTime() < ADMIN_OTP_RESEND_COOLDOWN_MS) {
    const waitMs = ADMIN_OTP_RESEND_COOLDOWN_MS - (Date.now() - latest.createdAt.getTime())
    return { throttled: true as const, retryAfterMs: waitMs }
  }
  // Invalidate any earlier unconsumed codes for this email.
  await prisma.adminOtpCode.updateMany({
    where: { email: normalized, consumedAt: null },
    data: { consumedAt: new Date() },
  })
  await prisma.adminOtpCode.create({
    data: {
      email: normalized,
      codeHash: hashAdminOtp(normalized, code),
      expiresAt: new Date(Date.now() + ADMIN_OTP_TTL_MS),
      ip,
    },
  })
  return { throttled: false as const, code }
}

export async function verifyAdminOtp(email: string, code: string) {
  const normalized = normalizeEmail(email)
  const clean = String(code ?? '').replace(/\D/g, '')
  if (clean.length !== 6) return { ok: false as const, error: 'Enter the 6-digit code.' }

  const row = await prisma.adminOtpCode.findFirst({
    where: { email: normalized, consumedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: 'desc' },
  })
  if (!row) return { ok: false as const, error: 'Code expired. Request a new one.' }
  if (row.attempts >= ADMIN_OTP_MAX_ATTEMPTS) {
    await prisma.adminOtpCode.update({ where: { id: row.id }, data: { consumedAt: new Date() } })
    return { ok: false as const, error: 'Too many attempts. Request a new code.' }
  }
  const expected = Buffer.from(row.codeHash, 'hex')
  const actual = Buffer.from(hashAdminOtp(normalized, clean), 'hex')
  const matches = expected.length === actual.length && crypto.timingSafeEqual(expected, actual)
  if (!matches) {
    await prisma.adminOtpCode.update({ where: { id: row.id }, data: { attempts: { increment: 1 } } })
    const left = Math.max(0, ADMIN_OTP_MAX_ATTEMPTS - (row.attempts + 1))
    return { ok: false as const, error: left > 0 ? `Incorrect code. ${left} attempt${left === 1 ? '' : 's'} left.` : 'Too many attempts. Request a new code.' }
  }
  await prisma.adminOtpCode.update({ where: { id: row.id }, data: { consumedAt: new Date() } })
  return { ok: true as const }
}

export function maskEmail(email: string | null | undefined): string {
  const normalized = normalizeEmail(email)
  const [local, domain] = normalized.split('@')
  if (!local || !domain) return 'your email'
  const head = local.slice(0, 2)
  return `${head}${'•'.repeat(Math.max(2, Math.min(6, local.length - 2)))}@${domain}`
}
