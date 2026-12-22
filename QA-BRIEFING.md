# Chapturs QA Loop — Briefing

Written 2026-12-21 by Hermes (prior session was about NVIDIA NOCA; NOCA rejected as wrong tool — this is the replacement plan).

## Goal

Use Hermes to drive a real browser against Chapturs, exercise the real user-facing flows, and surface bugs that only show up when actually using the site:

1. Chapter importing (bulk text import → chapters)
2. Full-book import: chapter-split detection + story preview, plus .docx/.pdf parsing
3. Translation system operability (reader-side translations, fan translations, suggestions, review, voting)
4. Exploratory pass for anything else: console errors, hydration mismatches, failed network calls, 4xx/5xx, broken links, empty states, mobile layout, slow loads, auth edge cases

Deliverable: a triage list of concrete bugs (route, repro steps, evidence: screenshot / console / response), not vague impressions. Fixes only when Sam asks — the first job is finding.

## Environment facts

- Repo: ~/chapturs (Next.js, turbopack, `npm run dev` on :3000; Node 20.x per engines, local node is v22.22.3).
- Live site: https://chapturs.com — HTTP 200, fast. Deployed via GitHub Actions on push to main; VPS pm2 process `chapturs` on RackNerd 104.168.117.163 (skill: chapturs-vps).
- Repo is hybrid: README says "project archive, not intended to be built" but it has full src/, node_modules, playwright config. Treat the deployed site/VPS as the source of truth if local drifts.
- No local .env/.env.local. .env.example keys: DATABASE_URL, AUTH_URL, AUTH_SECRET, AUTH_GOOGLE_*, R2_* (5), FREE_TIER_*, STRIPE_*, OPENROUTER_API_KEY, GOOGLE_BOOKS_API_KEY, GOOGLE_CLOUD_VISION_API_KEY, NEXT_PUBLIC_RECAPTCHA_*, SENTRY_DSN, ADMIN_EMAIL/ADMIN_BOOTSTRAP_PIN.
- Real values exist on VPS: /opt/chapturs/.env.production (root-readable via SSH key). Treat as secrets; never print them in chat or write them into committed files.
- Local DB: none. Docker works (WSL Ubuntu + systemd, Docker 29.5.2); can spin up postgres:16 locally if going the local-clone route.
- Auth: next-auth with Google + GitHub + Discord OAuth only (no credentials provider). Testing logged-in creator flows requires either real OAuth login or a seeded session/storageState.
- Translation model: src/lib/translation.ts → OpenRouter `LLM_TRANSLATION_MODEL` (default meta-llama/llama-3.3-70b-instruct). Translation tests cost real OpenRouter credits.
- Uploads: R2 (Cloudflare). Document parsing: /api/upload/parse-document (.docx via mammoth, .pdf via pdf-parse; 20MB cap; auth required).
- Gutenberg import pipeline: src/lib/gutenberg-import/* (fetch-text, parse-url, importer, generate-characters, generate-glossary) + /api/admin/import/gutenberg.
- Existing e2e: tests/achievements.spec.ts, tests/mobile-smoke.spec.ts; playwright.config.ts = mobile Chrome/Safari projects, webServer `npm run dev`, baseURL 127.0.0.1:3000. No auth fixtures.

## Key routes found

- Creator flows: /creator/upload (AdvancedUploader.tsx), /creator/works/[id]/import (BulkImportPage: paste text → POST /api/works/[id]/import → returns count), /creator/work/[id]/chapters, /creator/works/[id]/import
- Reader: /story/[id], /story/[id]/chapter/[chapterId], /reader, /reader/stats, /reader/settings
- Translations: /translations, /translations/review, /translations/review/[id]; APIs /api/translations/{submit,suggestions,vote,[id]}, /api/fan-translations/{[id],[id]/suggest,[id]/rate}
- Admin import: /api/admin/import/gutenberg
- Upload APIs: /api/upload/{request,confirm,parse-document,cover,debug,delete}

## Decisions (from Sam, 2026-12-21)

- Test on the live site (chapturs.com) as fully as possible. Use a local instance only for things that can't safely be done against production (deliberately breaking things, injecting failures). Local clone setup (env from VPS + local Postgres + OAuth workaround) is a fallback, not the default.
- Sam isn't sure which login to use; explain at the start of the session and get him to log in interactively once.

## Findings from follow-up recon

- Translation model is NOT free-tier: VPS /opt/chapturs/.env.production has no LLM_TRANSLATION_MODEL, so src/lib/translation.ts falls back to `meta-llama/llama-3.3-70b-instruct` (paid OpenRouter model). `/api/works/[id]/assess` also calls OpenRouter. Translation tests will spend small real credits unless `LLM_TRANSLATION_MODEL` is set to a `:free` variant in VPS env + pm2 reload. Flag this to Sam — free-tier rate limits would also make translations flaky for real users.
- No DELETE endpoint for works (`/api/works/[id]` only has GET/PUT). Test works created on prod cannot be deleted through the API; cleanup means DB delete on the VPS (careful) or leaving clearly-named QA works behind. Note this before creating anything on prod.
- VPS /opt/chapturs is a built artifact (no .git). Local repo main == origin/main.
- VPS env keys present: DATABASE_URL, DIRECT_URL, AUTH_*, GOOGLE_*, OPENROUTER_API_KEY, GROQ_API_KEY, RESEND_*, UPSTASH_*, STRIPE_*, ADMIN_EMAIL, ADMIN_BOOTSTRAP_PIN, NODE_ENV. (No LLM_TRANSLATION_MODEL.)
- Auth: next-auth OAuth only, Google configured on VPS. APIs return 401 without session; creator pages require login. Sessions are acquired per the "Login / browser session" section below.

## Open questions for Sam

1. Push the BUG-1 www→apex fix now (commit f8d1f83 is local, unpushed)? It triggers the auto-deploy.
2. OK to set `LLM_TRANSLATION_MODEL` to a `:free` model on the VPS, or test translation against the paid default with a small spend?
3. Test works created on prod: leave named "QA-TEST ..." for inspection, or delete via DB on the VPS after?

## Bug log

- BUG-1 (fix committed locally, not pushed; workaround verified): Google sign-in fails from www.chapturs.com with the generic "Server error / There is a problem with the server configuration" page. Server log: `[auth][error] InvalidCheck: pkceCodeVerifier value could not be parsed` (Auth.js wraps "cookie was missing" into the same message; non-client-safe auth errors are shown as error=Configuration). Cause proven in browser via CDP: AUTH_URL=https://chapturs.com so the OAuth callback is always apex, but www.chapturs.com is served directly (200, no redirect) and sign-in links are relative — signing in from www sets the host-only pkce cookie on www, which is not sent to the apex callback → InvalidCheck. Manual cookie-jar callback on apex passed the checks (reached token exchange).
  - Workaround VERIFIED by Sam: logging in from https://chapturs.com/auth/signin (apex, no www) works. Incognito/clearing cookies does nothing on its own if the tab is still on www.
  - Fix: commit f8d1f83 "1.1: redirect www to apex so OAuth PKCE login works" adds next.config.js redirects() with host matcher www.chapturs.com → https://chapturs.com/:path* (permanent). Verified config loads; NOT pushed yet (Sam to say go — push triggers GH Actions deploy). After deploy verify `curl -I https://www.chapturs.com/` returns the redirect and login works starting from www.

## Login / browser session (verified facts for QA runs)

- Auth: next-auth v5 beta.29, OAuth only (Google configured on VPS; GitHub/Discord providers only active if AUTH_GITHUB_ID / AUTH_DISCORD_ID set — not set on VPS). Login works from https://chapturs.com (apex).
- Sam has logged in successfully on apex; the new session needs a reusable session: either have Sam log in once in Windows Chrome and attach over CDP (chrome.exe --remote-debugging-port=9222 --user-data-dir=...), or drive a headed/Playwright Chromium login where Sam completes Google sign-in interactively, then save storageState. Never type/ask for passwords in chat.
- API auth: unauthenticated calls to /api/works/[id]/import, /api/translations/submit, /api/upload/request return 401. Creator pages redirect to /auth/signin via middleware.
- A synthetic (curl) sign-in flow works to the point of Google callback; token exchange fails on fake code as expected — useful for testing auth error paths without an account.
- NextAuth error page: non-client-safe AuthError types (InvalidCheck, OAuthCallbackError, CallbackRouteError, etc.) render as "Configuration" → "Server error / There is a problem with the server configuration". Always check `/root/.pm2/logs/chapturs-error.log` on the VPS for the real error.

## QA loop plan (once env decided)

1. Bring up target (dev server or live URL), confirm load, record baseline.
2. Write a Playwright script under tests/qa/ that crawls key routes/flows and captures: console messages, page errors, failed requests, responses ≥400, screenshots. Append results to a JSON report in workspace.
3. Scripted deterministic passes first (chapter import with crafted fixtures: clean text, weird headings like "Chapter 1", "CHAPTER ONE", "Ch. 2", "1."; .docx and .pdf samples; huge paste; unicode/emoji/CRLF; empty/whitespace; split edge cases, preview accuracy).
4. Exploratory pass with browser_exec as a confused user: back button, refresh mid-flow, deep links, empty inputs, double-submit, rapid clicks, mobile viewport, ad blockers/console noise, auth redirects.
5. Translation operability: submit/suggest/vote/review flows, language switching in reader, error states when model/key fails.
6. Read traces, triage into bugs with screenshots/console/HTTP evidence.
7. Only then discuss fixes; commit per fix in the usual "1.1: description" style.

## First steps for the new session

- Read this file, then confirm the open questions above with Sam.
- Keep fixture files in ~/.hermes/cache/scratch/chapturs-qa/ (persist in repo tests/qa/fixtures only if Sam wants them committed).
- Do not print any env secret values in chat; reference names only.
