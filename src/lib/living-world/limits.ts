import { prisma } from '@/lib/database/PrismaService'

/**
 * Living World v1 rules.
 *
 * These exist to keep a shared universe coherent and to bound the AI spend:
 * every published world chapter triggers one contradiction scan + one lore
 * extraction call (cheap models, but capped so a single prolific writer can't
 * flood the canon). Limits are per world and enforced server-side on publish
 * and on work attachment — never only in the UI.
 */

export interface WorldLimits {
  openForRequests: boolean
  maxChapterChars: number
  minChapterChars: number
  maxChaptersPerWeek: number
  maxWorksPerWriter: number
}

export const DEFAULT_WORLD_LIMITS: WorldLimits = {
  openForRequests: true,
  maxChapterChars: 15000,
  minChapterChars: 1500,
  maxChaptersPerWeek: 1,
  maxWorksPerWriter: 2,
}

export function limitsFromWorld(world: Partial<WorldLimits> | null | undefined): WorldLimits {
  return {
    openForRequests: world?.openForRequests ?? DEFAULT_WORLD_LIMITS.openForRequests,
    maxChapterChars: world?.maxChapterChars ?? DEFAULT_WORLD_LIMITS.maxChapterChars,
    minChapterChars: world?.minChapterChars ?? DEFAULT_WORLD_LIMITS.minChapterChars,
    maxChaptersPerWeek: world?.maxChaptersPerWeek ?? DEFAULT_WORLD_LIMITS.maxChaptersPerWeek,
    maxWorksPerWriter: world?.maxWorksPerWriter ?? DEFAULT_WORLD_LIMITS.maxWorksPerWriter,
  }
}

export type WorldRole = 'founder' | 'council' | 'contributor'

/** Founder (LivingWorld.founderId) or an admitted council/contributor member. */
export async function getWorldRole(worldId: string, userId: string): Promise<WorldRole | null> {
  const [world, member] = await Promise.all([
    prisma.livingWorld.findUnique({ where: { id: worldId }, select: { founderId: true } }),
    prisma.worldCouncilMember.findUnique({
      where: { worldId_userId: { worldId, userId } },
      select: { role: true },
    }),
  ])
  if (world?.founderId === userId) return 'founder'
  if (member) return (member.role as WorldRole) ?? 'contributor'
  return null
}

export async function isWorldMember(worldId: string, userId: string): Promise<boolean> {
  return (await getWorldRole(worldId, userId)) !== null
}

/** Founder or council — may review join requests, resolve flags, edit canon. */
export async function canGovernWorld(worldId: string, userId: string): Promise<boolean> {
  const role = await getWorldRole(worldId, userId)
  return role === 'founder' || role === 'council'
}

type GuardFailure = { ok: false; code: string; error: string; details?: Record<string, unknown> }
type GuardOk = { ok: true }

/**
 * Chapter-length guard. Call on both create-as-published and PATCH→published.
 * `textLength` is the plain-text length (extractPlainText), not JSON size.
 */
export function validateWorldChapterLength(
  limits: WorldLimits,
  textLength: number,
): GuardOk | GuardFailure {
  if (textLength > limits.maxChapterChars) {
    return {
      ok: false,
      code: 'WORLD_CHAPTER_TOO_LONG',
      error: `Chapters in this world are limited to ${limits.maxChapterChars.toLocaleString('en-US')} characters (this one is ${textLength.toLocaleString('en-US')}). Split it into smaller chapters.`,
      details: { maxChapterChars: limits.maxChapterChars, length: textLength },
    }
  }
  if (textLength < limits.minChapterChars) {
    return {
      ok: false,
      code: 'WORLD_CHAPTER_TOO_SHORT',
      error: `Chapters in this world need at least ${limits.minChapterChars.toLocaleString('en-US')} characters (this one is ${textLength.toLocaleString('en-US')}).`,
      details: { minChapterChars: limits.minChapterChars, length: textLength },
    }
  }
  return { ok: true }
}

/**
 * Weekly quota guard: count the user's published chapters in this world over
 * the trailing 7 days (excluding the chapter being published now, so editing
 * or re-publishing a chapter doesn't consume quota).
 */
export async function validateWorldWeeklyQuota(
  worldId: string,
  limits: WorldLimits,
  userId: string,
  excludeSectionId?: string,
): Promise<GuardOk | GuardFailure> {
  const weekAgo = new Date(Date.now() - 7 * 86400000)
  const published = await prisma.section.count({
    where: {
      status: 'published',
      publishedAt: { gte: weekAgo },
      ...(excludeSectionId ? { id: { not: excludeSectionId } } : {}),
      work: {
        livingWorldId: worldId,
        author: { userId },
      },
    },
  })
  if (published >= limits.maxChaptersPerWeek) {
    return {
      ok: false,
      code: 'WORLD_WEEKLY_LIMIT',
      error: `This world allows ${limits.maxChaptersPerWeek} chapter${limits.maxChaptersPerWeek === 1 ? '' : 's'} per writer per week. You've already published ${published} in the last 7 days — the next slot opens as your oldest chapter ages out of the window.`,
      details: { maxChaptersPerWeek: limits.maxChaptersPerWeek, publishedLast7Days: published },
    }
  }
  return { ok: true }
}

/**
 * Works-per-writer guard when attaching a work to a world.
 */
export async function validateWorldWorkAttachment(
  worldId: string,
  limits: WorldLimits,
  userId: string,
  workId: string,
): Promise<GuardOk | GuardFailure> {
  const work = await prisma.work.findUnique({
    where: { id: workId },
    select: { id: true, livingWorldId: true, author: { select: { userId: true } } },
  })
  if (!work) return { ok: false, code: 'WORK_NOT_FOUND', error: 'Work not found' }
  if (work.author.userId !== userId) {
    return { ok: false, code: 'WORK_NOT_OWNED', error: 'You can only attach your own work' }
  }
  if (work.livingWorldId === worldId) return { ok: true }
  if (work.livingWorldId && work.livingWorldId !== worldId) {
    return { ok: false, code: 'WORK_IN_OTHER_WORLD', error: 'This work already belongs to another Living World' }
  }
  const attached = await prisma.work.count({
    where: { livingWorldId: worldId, author: { userId } },
  })
  if (attached >= limits.maxWorksPerWriter) {
    return {
      ok: false,
      code: 'WORLD_WORK_LIMIT',
      error: `You can have ${limits.maxWorksPerWriter} work${limits.maxWorksPerWriter === 1 ? '' : 's'} in this world. Detach another work first.`,
      details: { maxWorksPerWriter: limits.maxWorksPerWriter, attached },
    }
  }
  return { ok: true }
}
