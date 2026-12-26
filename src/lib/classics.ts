import { Prisma } from '@prisma/client'

/**
 * Public-domain Classics archive (Project Gutenberg imports).
 *
 * Ranking policy: original creator works come first everywhere. The classics
 * archive stays fully indexed and reachable (dedicated /classics page, title
 * search, explicit browse toggle) but is excluded by default from discovery
 * surfaces — main feed, browse default sort, trending — so real user content
 * is what a reader sees first as it arrives. Nothing is deleted; classics are
 * simply demoted behind originals.
 */

export const CLASSICS_AUTHOR_USERNAME = 'chapturs_classics'
export const CLASSICS_AUTHOR_EMAIL = 'bot-imports@chapturs.com'

/** Prisma `where` fragment matching only the Classics archive works. */
export const IS_CLASSICS_WHERE: Prisma.WorkWhereInput = {
  author: { user: { email: CLASSICS_AUTHOR_EMAIL } },
}

/** Prisma `where` fragment excluding the Classics archive. */
export const EXCLUDE_CLASSICS_WHERE: Prisma.WorkWhereInput = {
  NOT: IS_CLASSICS_WHERE,
}

/** True when a feed/search item's author is the Classics import author. */
export function isClassicsItem(item: any): boolean {
  const username = item?.work?.author?.username ?? item?.author?.username
  return username === CLASSICS_AUTHOR_USERNAME
}
