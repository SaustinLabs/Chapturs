import { auth } from './src/auth-edge'
import { NextResponse } from 'next/server'

export default auth(function middleware(req) {
  const { pathname } = req.nextUrl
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
  if (pathname === '/api/admin' || pathname.startsWith('/api/admin/')) {
    if (!req.auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    return NextResponse.next()
  }

  // /admin + /admin-verify — must be signed in. The admin layout (and the
  // verify page's own API calls) then enforce the DB whitelist and the emailed
  // code 2FA session before any admin page renders.
  if (pathname === '/admin-verify' || pathname.startsWith('/admin-verify/') || pathname === '/admin' || pathname.startsWith('/admin/')) {
    if (!req.auth) {
      const url = new URL('/auth/signin', req.url)
      url.searchParams.set('callbackUrl', pathname)
      return NextResponse.redirect(url)
    }
  }

  // Signed-out visitors hitting account-only areas go to sign-in with a
  // callbackUrl instead of seeing an empty shell.
  const needsAuth =
    pathname === '/admin-verify' ||
    pathname.startsWith('/admin-verify/') ||
    pathname === '/creator' ||
    pathname.startsWith('/creator/') ||
    pathname === '/notifications' ||
    pathname === '/reader' ||
    pathname.startsWith('/reader/') ||
    pathname === '/contributor' ||
    pathname.startsWith('/contributor/')
  if (!req.auth && needsAuth) {
    const url = new URL('/auth/signin', req.url)
    url.searchParams.set('callbackUrl', pathname + (req.nextUrl.search || ''))
    return NextResponse.redirect(url)
  }

  // New user onboarding: redirect to /onboarding if username is still auto-generated.
  // hasSetUsername defaults to true for existing JWTs without the claim, so this only
  // triggers for users who signed in after this feature was deployed.
  if (req.auth && inferredHasSetUsername === false) {
    if (!pathname.startsWith('/onboarding') && !pathname.startsWith('/auth')) {
      return NextResponse.redirect(new URL('/onboarding', req.url))
    }
  }

  // Forward pathname for all passing requests so layouts can read it
  return NextResponse.next({
    request: { headers: new Headers({ ...Object.fromEntries(req.headers), 'x-pathname': pathname }) },
  })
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
