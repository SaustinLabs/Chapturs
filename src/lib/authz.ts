/**
 * Ownership helpers — the single place that knows Work.authorId is an Author.id,
 * NOT the session's User.id. Every route that checks "is this user the author of
 * this work?" must go through here; comparing Author.id to User.id silently
 * fails for every real user (it only passed in tests where both ids were fake
 * and equal).
 */
import { prisma } from '@/lib/database/PrismaService'

/** Resolve the Author profile id for a User id (null if the user has no author profile yet). */
export async function getAuthorId(userId: string | null | undefined): Promise<string | null> {
  if (!userId) return null
  const author = await prisma.author.findUnique({ where: { userId }, select: { id: true } })
  return author?.id ?? null
}

/** Find-or-create the Author profile id for a User id (for wallets / payees). */
export async function ensureAuthorId(userId: string): Promise<string> {
  const existing = await getAuthorId(userId)
  if (existing) return existing
  const created = await prisma.author.create({ data: { userId }, select: { id: true } })
  return created.id
}

/** True when the given user owns the work (either side may be null/invalid → false). */
export async function isWorkOwner(
  work: { authorId: string } | null | undefined,
  userId: string | null | undefined
): Promise<boolean> {
  if (!work || !userId) return false
  const authorId = await getAuthorId(userId)
  return !!authorId && work.authorId === authorId
}
