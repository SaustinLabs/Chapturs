# Admin panel access

The admin panel (`/admin/*`) is locked behind **whitelist + emailed-code 2FA**. There is no shared password.

## Who gets in

1. **Owner** — the Google account whose email equals `ADMIN_EMAIL` (env on the VPS). Always allowed, cannot be removed.
2. **Whitelisted admins** — emails listed in the `admin_access` table, managed at **Admin Terminal → Admin Access** (`/admin/access`). Only the owner can add/remove entries. Adding an email also grants the account the `admin` role (immediately if the user exists, otherwise on their first sign-in). Removing it demotes the account and kills its admin sessions.

Nobody else can see any admin page or call any `/api/admin/*` endpoint.

## The 2FA step

- Opening any `/admin` page without a verified session redirects to `/admin-verify`.
- That page emails a 6-digit code to the admin's address via Resend (valid 10 minutes, 45s resend cooldown, 5 attempts, only the SHA-256 hash of the code is stored).
- On success an opaque 256-bit token is stored (hashed) in `admin_sessions` and set as an HttpOnly cookie for 12 hours. **Lock admin panel** on `/admin/access` (or `POST /api/admin/auth/logout`) revokes it immediately.
- Admin API routes call `denyUnlessVerifiedAdmin()` (`src/lib/admin/guard.ts`) which re-checks everything against the DB on every request (whitelist + role + admin session) — the NextAuth JWT role is not trusted.

## Tables

- `admin_access` — whitelist rows (email, note, added_by, created_at, last_login_at)
- `admin_otp_codes` — emailed codes (hash, expiry, attempts, consumed_at)
- `admin_sessions` — verified admin sessions (token hash, email, ip, user-agent, expiry, revoked_at)

## Env

- `ADMIN_EMAIL` — owner email (required; without it nobody is owner)
- `RESEND_API_KEY` — needed to deliver codes
- `NEXTAUTH_SECRET` — pepper for code hashing
- `ALLOW_ADMIN_BOOTSTRAP=true` — emergency only: re-enables the legacy PIN bootstrap endpoint `/api/admin/bootstrap` (disabled by default)

## Notes / gotchas

- `src/middleware.ts` gates `/admin*`, `/admin-verify`, `/api/admin/*` (sign-in required) and redirects signed-out visits to account-only areas (`/creator/*`, `/notifications`, `/reader/*`, `/contributor/*`) to sign-in with a `callbackUrl`. Keep middleware in `src/` — Next ignores a root-level `middleware.ts` when the app lives in `src/`.
- The admin layout (`src/app/admin/layout.tsx`) is the page gate; it no longer falls back to rendering children when `x-pathname` is missing.
- Whitelist changes take effect on the next request (DB check). JWT role is refreshed at sign-in (the auth jwt callback promotes whitelisted emails to `admin`).
