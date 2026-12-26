/**
 * Public author identity = PEN NAME first.
 *
 * - authors.displayName is the pen name the author chooses for readers to see
 *   (edited in Settings → Author pen name).
 * - users.displayName is the account name (usually the Google sign-in name).
 * Public surfaces must prefer the pen name so a creator can write under a
 * different name than their account.
 */
export function penNameOf(
  author?: {
    displayName?: string | null
    username?: string | null
    user?: { displayName?: string | null; username?: string | null } | null
  } | null,
  fallback = 'Unknown',
): string {
  if (!author) return fallback
  return (
    author.displayName?.trim() ||
    author.user?.displayName?.trim() ||
    author.user?.username?.trim() ||
    author.username?.trim() ||
    fallback
  )
}
