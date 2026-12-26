import { auth } from './auth-edge'
import { NextResponse } from 'next/server'

const LOCALE_CODES = new Set(['es', 'pt', 'fr', 'de', 'ja', 'zh'])

export default auth(function middleware(req) {
  const { pathname } = req.nextUrl

  // ---- Locale-prefixed public URLs (/es/story/..., /ja/browse, ...) ----
  // The prefix is stripped before routing and forwarded as a header; the root
  // layout reads it to render <html lang> + the right dictionary (also sets
  // the cookie so following unprefixed links keep the language). Pages carry
  // hreflang alternates pointing at these prefixed URLs.
  let localePrefix: string | null = null
  let routePath = pathname
  const prefixMatch = pathname.match(/^\/(es|pt|fr|de|ja|zh)(?=\/|$)/)
  // Next re-enters middleware for the rewritten route — on that second pass the
  // locale already travelled in x-chapturs-locale, so don't match a prefix or
  // canonicalize again (doing so loops: /ja -> / -> /ja ...).
  const alreadyRewritten = req.headers.get('x-chapturs-locale')
  if (alreadyRewritten) {
    routePath = pathname
  } else if (prefixMatch) {
    localePrefix = prefixMatch[1]
    routePath = pathname.slice(localePrefix.length + 1) || '/'
  } else if (req.method === 'GET') {
    // Visitor already picked a non-English language → canonicalize to the
    // prefixed URL so the address bar / shares / crawls stay consistent.
    const chosen = req.cookies.get('chapturs_locale')?.value
    if (chosen && LOCALE_CODES.has(chosen)) {
      const url = req.nextUrl.clone()
      url.pathname = `/${chosen}${pathname === '/' ? '' : pathname}`
      return NextResponse.redirect(url)
    }
  }
  const lp = (p: string) => (localePrefix ? `/${localePrefix}${p === '/' ? '' : p}` : p)
  const finalize = (headers: Headers) => {
    if (!localePrefix) return NextResponse.next({ request: { headers } })
    const url = req.nextUrl.clone()
    url.pathname = routePath
    headers.set('x-pathname', routePath)
    headers.set('x-chapturs-locale', localePrefix)
    const res = NextResponse.rewrite(url, { request: { headers } })
    res.cookies.set('chapturs_locale', localePrefix, { path: '/', maxAge: 31536000, sameSite: 'lax' })
    return res
  }

  const username = (req.auth?.user as any)?.username as string | undefined
  const hasSetUsername = (req.auth?.user as any)?.hasSetUsername as boolean | undefined
  const inferredHasSetUsername =
    typeof hasSetUsername === 'boolean'
      ? hasSetUsername
      : typeof username === 'string'
        ? !/_\d+$/.test(username)
        : undefined

  // /api/admin/* — must be signed in; the route handlers run the full
  // whitelist + emailed-code 2FA gate (DB-backed, see lib/admin/guard.ts).
  if (routePath === '/api/admin' || routePath.startsWith('/api/admin/')) {
    if (!req.auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    return NextResponse.next()
  }

  // /admin + /admin-verify — must be signed in. The admin layout (and the
  // verify page's own API calls) then enforce the DB whitelist and the emailed
  // code 2FA session before any admin page renders.
  if (routePath === '/admin-verify' || routePath.startsWith('/admin-verify/') || routePath === '/admin' || routePath.startsWith('/admin/')) {
    if (!req.auth) {
      const url = new URL(lp('/auth/signin'), req.url)
      url.searchParams.set('callbackUrl', pathname)
      return NextResponse.redirect(url)
    }
  }

  // Signed-out visitors hitting account-only areas go to sign-in with a
  // callbackUrl instead of seeing an empty shell.
  const needsAuth =
    routePath === '/admin-verify' ||
    routePath.startsWith('/admin-verify/') ||
    routePath === '/creator' ||
    routePath.startsWith('/creator/') ||
    routePath === '/notifications' ||
    routePath === '/reader' ||
    routePath.startsWith('/reader/') ||
    routePath === '/contributor' ||
    routePath.startsWith('/contributor/')
  if (!req.auth && needsAuth) {
    const url = new URL(lp('/auth/signin'), req.url)
    url.searchParams.set('callbackUrl', pathname + (req.nextUrl.search || ''))
    return NextResponse.redirect(url)
  }

  // New user onboarding: redirect to /onboarding if username is still auto-generated.
  // hasSetUsername defaults to true for existing JWTs without the claim, so this only
  // triggers for users who signed in after this feature was deployed.
  if (req.auth && inferredHasSetUsername === false) {
    if (!routePath.startsWith('/onboarding') && !routePath.startsWith('/auth')) {
      return NextResponse.redirect(new URL(lp('/onboarding'), req.url))
    }
  }

  // Forward pathname (and any locale header) for all passing requests so
  // layouts can read them.
  return finalize(new Headers({ ...Object.fromEntries(req.headers), 'x-pathname': routePath }))
})

export const config = {
  // https://nextjs.org/docs/app/building-your-application/routing/middleware#matcher
  matcher: [
    '/admin',
    '/admin/:path*',
    '/admin-verify',
    '/api/admin/:path*',
    '/((?!api|_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|.*\\.[^/]+$).*)',
  ],
}
