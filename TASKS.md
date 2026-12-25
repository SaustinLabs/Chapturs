# Chapturs — Master Task List

> Last updated: July 5, 2026
> **Legend:** ✅ Done · 🔶 Partial / in progress · ⬜ Not started
> **Format:** Every task has a unique numeric ID, concise title, status, and notes.

---

## ID Normalization Note

Two duplicate IDs were resolved. No tasks were deleted or merged.

| Old ID | New ID | Task | Reason |
|--------|--------|------|--------|
| 105 (second occurrence) | 110 | Publishing flow options in editor | Duplicate of ID 105 (New user onboarding) |
| 108 (second occurrence) | 111 | Rich text font-family support in editor toolbar | Duplicate of ID 108 (API keys to GitHub Secrets) |

---

## 🔴 Immediate / Blocking (do these now)

| # | Task | Status | Notes |
|---|------|--------|-------|
| 1 | Run bootstrap flow: sign in → `/admin/bootstrap` → enter PIN → sign out → sign back in | ✅ | Confirmed done by user |
| 2 | Verify `RESEND_API_KEY` + `EMAIL_FROM` are in GitHub Secrets | ✅ | Confirmed set by user |
| 3 | Run `npx prisma db push` on the production DB | ✅ | Verified July 5 — DB already synced. `CommunityLink.signupCount`, `User.communityRef`, and all achievement tables are live. |
| 4 | Set up Admin → Settings → Email Addresses in the admin panel | ✅ | Defaults to `@chapturs.com` values which are functional; no blocking issue confirmed |
| 113 | Admin panel security — whitelist + emailed-code 2FA, DB gate on every admin page/API, bootstrap PIN off | ✅ | 2026-12-22: `admin_access`/`admin_otp_codes`/`admin_sessions`, `/admin-verify`, `/admin/access` (owner-only whitelist), `denyUnlessVerifiedAdmin()` on all 16 admin route handlers, `docs/operations/admin-access.md`. Also fixed: `middleware.ts` was never built (root vs src/) — moved to `src/middleware.ts` |
| 114 | Per-route metadata for client pages + signed-out redirects on account areas | ✅ | 2026-12-22: `layout.tsx` metadata for search/library/subscriptions/notifications/translations/auth/reader/creator/*/contributor; guest `/creator/*`, `/notifications`, `/reader/*`, `/contributor/*` → sign-in with callbackUrl |
| 115 | Add DMARC TXT record for chapturs.com | ⬜ | Owner action in Cloudflare DNS: `_dmarc.chapturs.com` TXT `v=DMARC1; p=none; rua=mailto:dmarc@chapturs.com` |
| 108 | Add `GOOGLE_BOOKS_API_KEY`, `GOOGLE_CLOUD_VISION_API_KEY`, `NEXT_PUBLIC_RECAPTCHA_SITE_KEY`, `RECAPTCHA_SECRET_KEY` to GitHub Secrets + VPS env | ⬜ | Documented in `.env.example`; Vision + reCAPTCHA code is live but keys must be set for them to activate |
| 112 | Install and configure Squad multi-agent dev team in repo | ✅ | `squad init` run; `.squad/` scaffold created; decisions.md, routing.md, wisdom.md, identity files seeded with Chapturs context; team cast via VS Code Squad agent mode |

---

## 🟠 Pre-Launch Essentials

### Infrastructure

| # | Task | Status | Notes |
|---|------|--------|-------|
| 5 | Cloudflare Email Routing for all inboxes | ✅ | Done by user |
| 6 | Confirm domain DNS is healthy (R2, Resend DKIM, CF email routing coexist) | ✅ | Audited 2026-12-21: CF Email Routing MX + SPF, Resend DKIM (resend._domainkey) + send.chapturs.com MX/TXT present, domain verified in Resend (sending enabled). No DMARC record — recommended `v=DMARC1; p=none; rua=mailto:…` (needs Cloudflare DNS access). |
| 7 | Test welcome email end-to-end with a fresh signup | ⬜ | New code — verify Resend actually fires |
| 8 | Test chapter rejection email end-to-end | ⬜ | New code — requires a moderation queue item |

### Legal & Content Policy

| # | Task | Status | Notes |
|---|------|--------|-------|
| 9 | Write a dedicated DMCA policy page (`/dmca`) | ✅ | `/app/dmca/page.tsx` — full takedown + counter-notice procedure, links `dmca@chapturs.com` |
| 10 | Review Terms of Service — ensure it mentions AI-generated content rules | ✅ | Added section 5 (AI-Generated Content) to `/terms/page.tsx` and section 4.4 to `/legal/terms/page.tsx` — covers disclosure requirement, labeling rules, and enforcement for undisclosed AI content |
| 10a | AI-use disclosure framework for authors | ✅ | `aiUseDisclosure` field on Work schema (none/assisted/generated); radio selector in creator work edit page; disclosure badge on story page |
| 11 | Age verification / parental advisory for mature-rated works | ✅ | `MaturityGate.tsx` — full-screen interstitial for R/NC-17 works; localStorage consent; wraps StoryPageClient in story page |
| 12 | Privacy policy audit — confirm GDPR/CCPA delete-account flow works | ✅ | `DELETE /api/user/account` with cascade delete; Danger Zone section in Reader Settings with typed confirmation modal |

### SEO & Discoverability

| # | Task | Status | Notes |
|---|------|--------|-------|
| 13 | Audit sitemap.ts — confirm all public story/author pages are included | ✅ | Added /trending, /search, /about/roadmap, /features, /contact, /dmca to static routes; dynamic story + user profile routes already present |
| 14 | Per-story `og:image` meta tags using cover art | ✅ | Fixed `resolveCoverSrc` bug in story layout — was passing wrong args, now returns correct absolute URL |
| 15 | Per-chapter `og:description` using chapter hook / first paragraph | ✅ | Chapter layout also fixed — og:image now works for chapter social shares |
| 16 | Canonical URLs on paginated/filtered pages | ✅ | /browse and /trending extracted to server wrappers (BrowsePageClient, TrendingPageClient) that export metadata with canonical alternates |

---

## 🟡 Active / Growth

### Feed & Discovery

| # | Task | Status | Notes |
|---|------|--------|-------|
| 17 | Feed reads `community_genres` cookie for cold-start seeding | ✅ | Cookie read in feed API; genre-matching works floated to top for guest visitors arriving via community links |
| 18 | Browse page: filter by genre, tags, completion status, update frequency | ✅ | URL-driven `/browse` — genre pills, status/sort pills, cover-image grid, load-more; no search query required |
| 19 | "New and Promising" section on homepage | ✅ | `NewAndPromisingSection.tsx` — horizontal scroll strip of recent works above InfiniteFeed |
| 20 | Trending page | ✅ | `/trending` — popular works sorted by viewCount; time filters (this week / this month / all time); rank badges for top 3; Trending added to sidebar nav |
| 105 | New user onboarding page with book taste discovery | ✅ | `/onboarding` — 2-step: username setup + book taste search via Google Books API (free, no key); extracted genres saved to `UserProfile.genreAffinities`; middleware-based redirect replaces annoying `UsernameGuard` popup; `hasSetUsername` JWT claim controls redirect lifecycle |

### Content Seeding

| # | Task | Status | Notes |
|---|------|--------|-------|
| 21 | Import 3–5 public domain works from Project Gutenberg | ✅ | 18 works, 606 chapters live on production. **July 5 bulk import:** added 13 works (Jekyll, 20K Leagues, Moby Dick, Tale of Two Cities, Great Expectations, Jane Eyre, Wuthering Heights, Metamorphosis, Tom Sawyer, Wizard of Oz, Ben Franklin, Souls of Black Folk, Study in Scarlet). 5 failed (retryable Gutendex timeouts). Holmes duplicates + title corruption fixed. Pipeline stable with race-condition guard. |
| 22 | Generate AI glossary entries for imported works | ✅ | Built into pipeline (`generate-glossary.ts`). Asks LLM directly about the work rather than parsing raw text. Runs during import. |
| 23 | Generate character profiles for imported works | ✅ | Built into pipeline (`generate-characters.ts`). Same direct-LLM approach. Runs during import. |

### Outreach

| # | Task | Status | Notes |
|---|------|--------|-------|
| 24 | Founding Creator Programme — identify 5–10 mid-tier targets on RoyalRoad/Wattpad | ⬜ | 1k–8k followers frustrated with current platforms |
| 25 | Draft the founding creator pitch email | ⬜ | 70% rev share for 12 months + founding badge + direct dev access |
| 26 | Generate community referral links for target communities (RoyalRoad LitRPG, Wattpad Romance etc.) | ⬜ | Use admin community links panel |

### Founding Creators Program (Beta)

| # | Task | Status | Notes |
|---|------|--------|-------|
| 96 | Achievements MVP schema + points ledger (`Achievement`, `UserAchievement`, `PointsLedger`, `LevelTier`) | ✅ | Schema live on prod. 5 level tiers + 11 achievements seeded via `prisma/seed.ts`. VPS synced April 14 2026. |
| 97 | Points event pipeline (`POINTS_EVENT_TYPE`) for reader/author/contributor triggers | ✅ | `awardPoints` wired: chapter publish (10pts + founding_creator check), glossary new entry (5pts), comment (3pts), first read per work (5pts). All fire-and-forget. Unit tests in `src/__tests__/points.test.ts`. |
| 98 | Profile "Achievements / Level" block with user visibility toggle | ✅ | `AchievementsBlock.tsx` wired into profile page; `PATCH /api/achievements/[userId]/visibility` ready (gracefully no-op until User.showAchievements is pushed) |
| 99 | Pin featured achievements in profile block | ✅ | `FeaturedAchievements.tsx` with star pins; `PATCH /api/achievements/[userId]/featured` ready; 4-pin cap enforced server-side. |
| 100 | Founding Creator cohort badge (first 100 publishing authors) | ✅ | Wired June 2026. `checkAndAwardFoundingCreator` fires on chapter publish (both section create and status change to published). Fire-and-forget. |
| 101 | "First!" reader window + anti-farm qualification | ✅ | Wired June 2026. Chapter publish opens 5-min window via `openFirstReaderWindow`. `POST /api/achievements/claim-first-reader` with >=60s dwell + scroll% qualification. |
| 102 | Author glossary achievement milestones (entry count + evolving definitions) | ✅ | Wired June 2026. `checkGlossaryMilestones` fires on new glossary entry. Milestones at 10/25/50/100 entries. |
| 103 | Author character index achievement milestones | ✅ | Wired June 2026. `checkCharacterMilestones` fires on new character profile. Milestones at 25/50/100. |
| 104 | High-impact contribution points: translations, audiobooks, fan-art, featured placements | ✅ | Wired June 2026. Comment feature -> 30pts + `featured_comment` badge. First read per work -> 5pts. Translation/audiobook/fan-art triggers ready for when those systems activate. |
| 110 | Publishing flow options in editor: upload document / paste document / continue writing | ✅ | Entry picker shown on new chapters: Write from scratch / Upload document / Paste text. Paste converts plain text to prose blocks and loads into editor. |
| 106 | Define release cadence UX (scheduled vs metadata-only) for beta publishing | ⬜ | Decide strict scheduling later if needed |
| 107 | Founder program policy doc for exact point values + award rules | ⬜ | Source-of-truth + public docs; values must be admin-editable in runtime settings to rebalance meta shifts |

### Notifications

| # | Task | Status | Notes |
|---|------|--------|-------|
| 27 | In-app notification centre (bell icon, unread count) | ✅ | Bell on desktop sidebar + mobile bottom nav Alerts tab; full `/notifications` page; per-notification mark-as-read; 60s polling |
| 28 | Weekly email digest of activity on followed works | ✅ | `/api/cron/weekly-digest` + reader opt-in toggle; scheduled via VPS crontab (Sundays 14:00 UTC) with `CRON_SECRET` (VPS env only); fixed chapter links to use section id. Verified end-to-end: sent=1, failed=0 |
| 29 | Web push notifications (service worker) | ⬜ | Nice-to-have, after in-app centre |

---

## 🔵 Known Code TODOs

These are literal `// TODO` comments in the codebase:

| # | File | Issue | Status | Notes |
|---|------|-------|--------|-------|
| 30 | `src/lib/r2-usage.ts:227` | Admin alert when R2 storage budget threshold hit | ✅ | Added \`notifyAdminStorageAlert\` and implemented in \`r2-usage.ts\` |
| 31 | `src/lib/ContentValidationService.ts:269` | Store content hashes for duplicate detection | ✅ | `Section.contentHash` (SHA-256 of normalised text, indexed) persisted on save/import/restore; backfilled 885 existing sections; `checkDuplicates` flags `duplicate_content` against published chapters in other works by other authors (same-author reposts excluded); validate UI shows the matched work title |
| 32 | `src/lib/ContentValidationService.ts:463` | Integrate image safety API (currently no-op) | ✅ | Google Cloud Vision SafeSearch — flags adult/violence/racy LIKELY+ images; graceful fallback to URL check if key absent |
| 33 | `src/lib/analytics/view-counter.ts:187` | Add `viewCount` field to Section model in Prisma schema | ✅ | Implemented DB logic in \`view-counter.ts\` to use \`viewCount\` field which was already in schema |
| 34 | `src/app/api/works/publish/route.ts` | Wire content validation checks into publish flow | ✅ | Validates ALL sections (not just first); removed auto-approve; mature content confirmation modal wired; PrePublishChecklist calls server validation; new `/api/works/[id]/validate` dry-run endpoint. |
| 80 | `src/app/api/user/taste-profile/route.ts` | `workCount < 12` gate suppresses onboarding survey on sparse platform | ✅ | Lowered to `workCount < 3` — survey now fires with minimal seeded content |
| 114 | `package.json` | `groq-sdk` is listed as a dependency but architecture decision bans it (use OpenRouter only) | ✅ | Removed; confirmed no call sites — all LLM calls use `openai` SDK via OpenRouter |

---

## 🔵 Phase 3 — Collaborative Editor

Schema (`WorkCollaborator`, `CollaborationActivity`) is in the DB. Only the UI and business logic are missing.

| # | Task | Status | Notes |
|---|------|--------|-------|
| 35 | Co-author invite by username UI | ✅ | Creator hub invite flow is live at `/creator/works/[id]/collaborators`; API + UI wired, collaborator removal endpoint added |
| 36 | Role-based permissions (owner / editor / contributor) | ✅ | Permission enforcement (`canEdit`, `canPublish`) now covers all creator write endpoints: sections, characters, import, schedule. Collaborator checks are live; see PR for details. |
| 37 | Revenue share config per collaborator | ✅ | PATCH endpoint for role/revenueShare; GET returns revenueShare. Inline editor in collaborators hub. |
| 38 | Collaboration activity log | ✅ | Activity API at `GET /api/works/[id]/collaborators/activity` returning 50-item feed; UI panel live in Creator Hub showing actor, action, timestamp. |
| 39 | Chapter locking (prevent simultaneous edits) | ✅ | Durable database-backed locking now live. `SectionLock` Prisma model created. Lock API (`GET/POST/DELETE /api/works/[id]/sections/[sectionId]/lock`) uses database queries. Handles multi-instance deployments. Editor lock lifecycle (acquire/renew/release) + UI blocks fully integrated. Locks survive across restarts. |
| 40 | Change suggestion mode (propose edit → accept/reject) | ⬜ | |
| 41 | Version history with per-author attribution | ⬜ | |
| 42 | Real-time co-editing (WebSocket / Pusher / Ably) | ⬜ | |
| 43 | Live cursor presence | ⬜ | |

---

## 🔵 Phase 4 — Ecosystem Expansion

| # | Task | Status | Notes |
|---|------|--------|-------|
| 44 | Reader highlight → suggest typo/wording fix | 🔶 | Suggestion submission route hardened with canonical transitions/validation + shared permission guards. Existing chapter reader selection flow submits to edit-suggestions; remaining refinement is dedicated ChapterBlockRenderer-native popover wiring. |
| 45 | Creator accept/reject queue for reader suggestions | ✅ | Added grouped moderation queue API (`/api/creator/suggestions/queue`) + new `CreatorSuggestionQueue` UI and updated creator suggestion page integration. |
| 46 | Series and Volumes grouping | ✅ | `Series`, `SeriesVolume`, `SeriesWork` Prisma models + migration SQL. API CRUD (`/api/series`, `/api/series/[id]`, `/api/series/[id]/works`). `SeriesManager` creator UI at `/creator/series`. Public reader page at `/series/[id]`. Series badges on story pages. |
| 47 | Series subscription (one click covers all works in a set) | ✅ | `/api/series/[id]/subscribe` (POST idempotent bulk-bookmark, DELETE removes). `SeriesSubscribeButton` client component with session-aware CTA. |
| 48 | Reader-to-reader recommendation ("finished X → also loved Y") | ✅ | `UserSignal(signalType='work_complete')` completion events via `POST /api/works/[id]/complete`. `src/lib/recommendations/reader-signals.ts` computes co-completion scores → `ContentSimilarity(similarityType='reader_to_reader')`. Integrated into `getRelatedWorks` cascade (layer 2b). Admin trigger extended; `reasonLabel` displayed on story pages. |
| 49 | "Readers Also Enjoyed" block on story pages | ✅ | Smart cascade: author picks → collaborative signals → reader-to-reader co-completion → semantic LLM Jaccard → trending → popular. `WorkSemanticProfile` + `AuthorRecommendation` schema, `similarity.ts` service, `/api/works/[id]/related` (now returns `reasonCode` + `reasonLabel`). |
| 49a | Author-curated "Readers Also Enjoyed" picks — Creator Hub UI | ✅ | Work-search autocomplete + pick list (max 4) added to `/creator/work/[id]/edit`. Auto-saves on add/remove. |
| 49b | Collaborative signal cron/trigger — periodically call `computeCollaborativeSignals` | ✅ | `.github/workflows/recommendation-refresh.yml` cron `0 */6 * * *` → `POST /api/admin/collaborative-signals` with `x-scheduler-secret` header. Runs collaborative + reader-to-reader together. Add `ADMIN_SCHEDULER_SECRET` to GitHub Actions Secrets. |

---

## 🟣 Phase 5 — Writers Room / Living World

> Build only after 500+ daily readers.

| # | Task | Status | Notes |
|---|------|--------|-------|
| 50 | `LivingWorld`, `CanonEntry`, `CanonCharacter`, `LoreContradictionFlag`, `WorldCouncilVote` Prisma models | ✅ | Schema + migration + world/canon repos + CRUD APIs |
| 51 | World definition UI (founder sets The Beginning + The End, canon characters) | ✅ | `WorldDefinitionForm.tsx` + `WritersRoomConsole.tsx` (creator hub) |
| 52 | Lore Master AI — OpenRouter agent for writer queries + contradiction scanning | ✅ | `lore-master-client.ts` + `contradiction-scanner.ts` + `/api/living-world/[worldId]/lore-master` |
| 53 | Canon graph (lore facts cite source chapters, spider-web model) | ✅ | `CanonGraph.tsx` — browse/add/filter canon entries by type |
| 54 | Vector-indexed lore store (pgvector or Pinecone) | ⬜ | Planned: `src/lib/living-world/vector-search.ts` — postgres LIKE fallback available |
| 55 | World Council (admin group with veto on canon disputes) | ✅ | Council model + votes API + CouncilPanel in WritersRoomConsole + admin page |
| 56 | World Atlas — browsable map for readers | ✅ | `WorldAtlas.tsx` — story cards grid at `/worlds/[slug]` |
| 57 | Lore Index — cross-story character/location cards | ✅ | `LoreIndex.tsx` — searchable, filterable entries + character cards |
| 58 | Timeline View — all stories plotted on world history | ✅ | `TimelineView.tsx` — chronological event list |
| 59 | Feed badge tagging stories as part of a Living World | ✅ | Living World badge in `FeedCard.tsx` + `StoryPageClient.tsx`; admin panel at `/admin/living-world` |

---

## 🟣 Phase 6 — AI Author Bots

> Structural filler for cold-start. Transparently labeled.

| # | Task | Status | Notes |
|---|------|--------|-------|
| 60 | Bot author DB record (`isBot: true` flag) | ⬜ | |
| 61 | Story outline generation pipeline (OpenRouter) | ⬜ | |
| 62 | Chapter-by-chapter generation with prior chapter context | ⬜ | |
| 63 | Scheduling / cron job for cadenced publishing | ⬜ | |
| 64 | Feed weight decay as real content accumulates | ⬜ | |
| 65 | "AI Author" label on story page and in feed | ⬜ | |
| 115 | External AI storytelling runtime concept spec (sleep/wake bots, chapter generation, critique, story-plan memory updates) | ✅ | Added architecture contract doc at `docs/architecture/ai-storytelling-external-bot-runtime-concept.md` for separate Hermes/OpenClaw-style builder agent |

---

## 💰 Monetization

| # | Task | Status | Notes |
|---|------|--------|-------|
| 66 | Enable Stripe integration (currently `premium_enabled: false`) | 🔶 | `premium_enabled` in SiteSettings; checkout gated. Flip to `'true'` in Admin → Settings to go live (zero redeploy). See `docs/operations/monetization-launch-checklist.md` for go-live steps. |
| 67 | Test Stripe webhook end-to-end on staging | 🔶 | Webhook idempotency + `StripeEventLog` implemented; admin event log API; local verification script. Test scaffolds in `src/__tests__/stripe-webhook.test.ts`, `stripe-checkout.test.ts`. Run `npm run verify:monetization`. Pending: live Stripe CLI replay on staging. |
| 68 | Creator payout flow (currently disabled) | 🔶 | Full payout state machine + admin UI + emails implemented. Test scaffold in `src/__tests__/payouts-flow.test.ts`. Pending: end-to-end staging payout ops run. |
| 69 | AdSense slots audit — confirm they're rendering in prod (not blank) | ✅ | Fixed false-positive adblock detection: removed proactive fetch probe (false positives on Firefox ETP / Brave Shields); now relies on Script onError callback |
| 116 | Reader tips / donations system (95/5 split) | ✅ | `Tip` model + Stripe Checkout (`POST /api/tips/checkout`) + webhook `completeTip()` (credits AuthorEarnings tipRevenue, notification), TipButton modal on story pages + profiles, recent tips on monetization page, admin settings (tips_enabled, tip_platform_fee_pct 5, min/max $1/$500). Verified in Stripe test mode: $5 tip → $0.25 fee / $4.75 creator. **VPS Stripe key is TEST mode — needs live keys to take real tips.** |
| 117 | Contest judging & prize awarding | ✅ | Fixed `/api/contests/[id]/enter` Author.id-vs-User.id ownership bug (all entries 403'd) + published-only check; contests page now loads creator's own works; admin `GET /entries` + `POST /award` (prizeSplit × prizePool → credits contestRevenue wallets, notifications, paidOut, completes contest) + admin Entries & Judging panel. Contest `adRevenueShare` still not auto-funding the pool. |
| 118 | Reading-session tracking from the reader | ✅ | Paginated reader records ReadingSession (sendBeacon on hide/close, ≥5s & ≥2% scroll) for signed-in users → reader stats, signals, future premium pool. Continuous-scroll reader still doesn't record sessions. |
| 119 | Chapturs Premium pool distribution (70/30 by reading time) | ✅ | Stripe invoice webhook → `PremiumRevenue`; monthly `distributePremiumPool` splits 70% of premium revenue pro-rata by premium-subscriber reading seconds; credits premiumRevenue wallets + notifications; `/api/cron/premium-pool` (3rd of month) + admin API. Verified with fixtures ($200 → $93.33/$46.67). Needs live Stripe keys + `premium_enabled` to collect real revenue. |
| 120 | Contest ad-revenue pooling | ✅ | Award now adds adRevenueShare% of settled ad revenue from entered works in the contest window into prizePool once (`Contest.adRevenueFunded`). Verified: $25 ads × 10% = $2.50 prize. |
| 121 | Collaborator invite/remove/edit fixes + invite revenue-share field | ✅ | Fixed Author.id-vs-User.id in collab GET/POST/PATCH/DELETE; deleted stale `collaborationPatchValidation.js` that shadowed the .ts (PATCH always 401); re-invite of removed collab restores the row; invite form takes Rev %; revenueShare flow verified live. Also same ownership fix in works/[id]/assess + creator-ads recommendations. |
| 122 | Continuous-scroll reader ReadingSession tracking | ✅ | Per-chapter session via sendBeacon on chapter change/hide/unmount (≥5s, ≥2% progress). |
| 123 | Ownership helper + revenue integration tests in CI | ✅ | `src/lib/authz.ts`; `tests/integration/revenue.test.ts` on real Postgres (settlement, tips, premium pool, contest award, authz); `.github/workflows/integration-tests.yml` (postgres:16, .js/.ts shadow guard); jest via next/jest. Contest award logic moved to `src/lib/revenue/contestAward.ts`. |
| 124 | Prisma migrations + no db push --accept-data-loss + verified backups | ✅ | Legacy migrations archived, baseline `20261225000000_init` marked applied on prod; deploy runs `prisma migrate deploy`; weekly pg_dump 17 backup (Sundays 03:15 UTC, 21-day retention, mode 600) restore-verified; `docs/operations/db-migrations-and-backups.md`. |
| 125 | Creator analytics fixes + chapter completion funnel | ✅ | avgReadTime from durationSeconds, chapterDropoff uses selected viewCount; new `chapterCompletions` (views/sessions/avg depth/avg duration/finished %) + table on /creator/analytics. |
| 126 | Earnings statement + CSV export | ✅ | `/api/creator/earnings` statement by month (ads/tips/premium/contests) + `?format=csv`; monetization page table + Export CSV link. |
| 127 | Daily money-pipeline ops-check | ✅ | `/api/cron/ops-check` emails ADMIN_EMAIL on stalled settlement, zero-split revenue, or missed premium pool; VPS cron 07:00 UTC. |
| 128 | Import chapters from a link (Google Docs / public text+HTML / RoyalRoad best-effort) | ✅ | `POST /api/works/[id]/import/url` + import-page UI (link, file upload .docx/.pdf/.txt/.md/.html, paste, custom split regex); shared `src/lib/import/*`; SSRF guard, 2 MB/60-chapter caps; tests in `tests/integration/import.test.ts` (CI). Verified live: Gutenberg Alice → 13 draft chapters. RoyalRoad Cloudflare 403 → clear paste/upload message. |
| 129 | Offsite R2 database backup upload | ✅ | `scripts/chapturs-r2-upload.py`: weekly dump → `r2://chapturs-images/backups/chapturs/`, size verified, 21-day prune; wired into `chapturs-backup.sh`; verified live (6.8 MB dump uploaded). |


---

## 🎨 UX / Polish

| # | Task | Status | Notes |
|---|------|--------|-------|
| 70 | `/features` page — update screenshots/copy to reflect current state | ✅ | Added Translator Profiles & Leaderboard card; copy audited against shipped features Dec 2026 |
| 109 | Keep `/about/roadmap` + `/features` synced with `TASKS.md` on every shipped/started feature | ✅ | Roadmap refreshed Dec 2026: Gutenberg seed content, notifications+digest, discovery extensions, notification centre marked live; founding program and monetization hardening marked in progress |
| 71 | Landing page (`/`) — review copy for current feature set | ✅ | Hero copy verified against live features; added Explore features / About CTAs alongside Google sign-in |
| 72 | Empty states: new user sees an onboarding prompt instead of a blank feed | ✅ | Authenticated empty feed now launches TasteProfileSurvey modal; guests get genre quick-pick buttons |
| 73 | Mobile layout audit across all main flows (feed, reader, editor) | ✅ | 390×844 emulated audit across 26 signed-in routes: zero horizontal overflow, zero console errors; mobile chapter bar (Chapters sheet, Glossary/Characters, Display settings, reactions, Prev/Next) verified working. Only probe 404s for bare /series (real route is /series/[id]). |
| 74 | Error boundary messaging — make user-facing errors friendlier | ✅ | Global `error.tsx` and `ErrorBoundary` component already had good UI; fixed `StoryPageClient` to use a static friendly message instead of raw `err.message` (prevents "Failed to fetch" showing to readers) |
| 75 | Loading skeleton coverage — any page missing a skeleton while data loads | ✅ | Shared `PageSkeleton` (cards/detail/list) + route-level `loading.tsx` for root, browse, search, trending, library, subscriptions, translations, notifications, story/[id], creator works/dashboard/fanart/analytics |
| 95 | Feed back-navigation: instant restore via module-level snapshot cache | ✅ | `src/lib/feedCache.ts` stores items+page+scroll on unmount; InfiniteFeed restores on mount (after auth settles); `staleTimes.dynamic: 30` added to next.config.js for router-level caching; taste-profile onboarding clears the cache so the fresh personalised feed always loads |
| 82 | Add Playwright mobile smoke tests (feed/reader/editor) for regression checks | ✅ | Added `playwright.config.ts`, mobile smoke suite, and npm scripts (`test:e2e`, `test:e2e:mobile`) |
| 81 | Sidebar expand should overlay (no content reflow); verify reader alignment on desktop + mobile | ✅ | Implemented fixed content lane + sliding sidebar (no main-content reflow when expanding) |
| 111 | Rich text font-family support in editor toolbar (TipTap `FontFamily`) | ✅ | `FontFamily` extension added to ChapterEditor; curated dropdown (8 serif/sans/mono families + reset) in BubbleToolbar; Google Fonts (Lora, Merriweather, Playfair, Crimson, EB Garamond) loaded via `<link>` in layout.tsx; round-trip already supported by convert.ts textStyle mark handler |

---

## 📊 Analytics & Monitoring

| # | Task | Status | Notes |
|---|------|--------|-------|
| 76 | Set up uptime monitoring (UptimeRobot / Better Uptime — free tier) | ✅ | VPS crontab every 5 min hits `/api/health`; on failure emails ADMIN_EMAIL via Resend (2h alert cooldown). `/usr/local/bin/chapturs-cron.sh health` |
| 77 | Error reporting (Sentry free tier) — currently errors only go to console | ✅ | Active in prod: `SENTRY_DSN`/`NEXT_PUBLIC_SENTRY_DSN` synced to VPS + passed to the client build, `https://*.sentry.io` allowed in CSP `connect-src` (was blocked). Verified zero console errors. |
| 78 | Review VPS resource usage — RAM / disk / CPU headroom before traffic | ✅ | Checked: ~630 MB / 1.9 GB RAM used, disk 50%, load low. |
| 79 | Log rotation on PM2 — ensure server logs don't fill the disk | ✅ | pm2-logrotate installed and active (10 MB × 5 files). |
| 113 | Cast Squad team via VS Code Agent mode (switch to Squad agent in Copilot Chat) | ✅ | Team cast: Danny (Lead), Linus (Frontend), Rusty (Backend), Basher (Tester), Scribe, Ralph. Universe: Ocean's Eleven. Charters + histories seeded with full Chapturs context. |

---

## 🌍 Translation System

Schema models (`Translation`, `TranslationSuggestion`, `TranslatorProfile`, `TranslationVote`, `FanTranslation`) are in place. Chapter reader has a language-selector UI. The content API route (`/api/chapter/[workId]/[chapterId]/content`) is wired and calls real LLM via `translateBatch`.

### Phase 1 — MVP (in progress)

| # | Task | Status | Notes |
|---|------|--------|-------|
| 83 | Real LLM translation in chapter content route | ✅ | `translateBatch` from `src/lib/translation.ts` wired into content route; uses `meta-llama/llama-3.1-8b-instruct` via OpenRouter |
| 84 | Fix `translation.ts` — remove broken `DescriptionTranslation` ref, correct model, batch API | ✅ | Rewrote: `translateOnDemand` + `translateBatch`, correct model, no broken Prisma calls |
| 85 | Add `preferredLanguage` field to User model + migrate | ✅ | Added `preferredLanguage String? @default("en")` to User model; migrated via `prisma db push` in deploy workflow |
| 86 | Pass `Accept-Language` / user preference as default `targetLanguage` in chapter page | ✅ | On mount: fetches user profile preference first, falls back to `navigator.language`; applies if in SUPPORTED_LANGUAGES |
| 87 | "Translated from X • Show original" banner in chapter reader | ✅ | Banner renders below chapter title when `targetLanguage !== 'en'`; one-tap revert resets language + detectedLanguage state |

### Phase 2 — Quality & Cost Controls

| # | Task | Status | Notes |
|---|------|--------|-------|
| 88 | Persist AI translations to DB (`FanTranslation` model, `TIER_1_OFFICIAL`) to avoid re-translating | ✅ | Fixed FK bug (`translatorId: null`); switched `create` → `upsert` on `(chapterId, languageCode, tier)` unique key; fire-and-forget `.catch()` so persist never blocks the response |
| 89 | Rate-limit translation requests per user/IP (e.g. 20 chapters/day for anon) | ✅ | In-memory sliding-window limiter (20 req/hr per IP) added to content route; purges stale entries every hour; sufficient until Redis is available |
| 90 | Chunk large chapters into ≤50 block batches before sending to LLM | ✅ | Added `translateBatchChunked` to `translation.ts`; auto-splits arrays >50 entries into sequential chunk calls; content route now uses this |

### Phase 3 — Community Translations (future)

| # | Task | Status | Notes |
|---|------|--------|-------|
| 91 | `TranslationSuggestion` submission UI — bilingual readers can propose better translations | ✅ | Inline suggestion form in chapter reader translation banner; POSTs to new `/api/fan-translations/[id]/suggest` endpoint |
| 92 | Voting UI for translation suggestions | ✅ | Star rating widget (1–5) in translation banner; POSTs to new `/api/fan-translations/[id]/rate`; resets on language change |
| 93 | Auto-promote community translation to canonical when votes > threshold | ✅ | Auto-promote fires in rate endpoint when ratingCount ≥ 5 and avgQuality ≥ 4.0; updates `section.defaultTranslationIdByLanguage` |
| 94 | `TranslatorProfile` hub — track translator reputation and language badges | ✅ | Live stats from `FanTranslation` + `TranslatorProfile` upsert on submit; `/translations/translators` leaderboard + `/translations/translators/[username]` profile (trust levels, badges, languages, recent translations), API `/api/translators` and `/api/translators/[username]`; linked from Translation Hub. Verified submit → leaderboard → profile. |

---

## ✅ Done (April 14 session)

| Task |
|------|
| Squad multi-agent dev team installed — `squad init` run, scaffold seeded with Chapturs context (task #112) |
| Admin security lockdown — middleware + server layout auth guard |
| Bootstrap PIN API + page |
| Admin settings + deploy workflow now include ADMIN_EMAIL + ADMIN_BOOTSTRAP_PIN |
| Email addresses consolidated into Admin → Settings → Email Addresses |
| og:image + og:description for story and chapter pages (tasks 14, 15) |
| community_genres cookie wired into feed cold-start (task 17) |
| New user empty state with genre quick-picks (task 72) |
| AdSense false-positive adblock detection fixed (task 69) |
| Rich text font-family support in editor toolbar (task 108) |
| Content validation wired into publish flow — all sections validated, auto-approve removed, maturity confirmation modal, PrePublishChecklist server-side checks, new validate API endpoint (task 34) |
| Sidebar expansion now overlays without reflow; reader content no longer shifts when opening sidebar (task 81) |
| Playwright mobile smoke tests added and passing for mobile home + creator editor (task 82) |
| Contact page reads live from SiteSettings |
| DMCA contact address added |
| Welcome email on first sign-up |
| Chapter rejection email wired to moderation queue |
| Community referral links system |
| Signup tracking with 30s polling |
| FEATURE_ROADMAP.md refreshed |
| "Readers Also Enjoyed" — smart similarity cascade: author picks → collaborative signals → semantic LLM tags → trending → popular fallback. WorkSemanticProfile + AuthorRecommendation schema, similarity service, `/api/works/[id]/related`, `/api/works/[id]/author-recommendations`. LLM now emits structured `semanticProfile` alongside QA assessment (zero extra cost). `ContentSimilarity` table auto-populated after every QA run. |
| Author-curated companion works API — `PUT /api/works/[id]/author-recommendations` (max 4, auth-gated to work owner) |
| Maturity gate (#11) — `MaturityGate.tsx` interstitial for R/NC-17 stories; localStorage consent; wired into `/story/[id]` |
| Delete account (#12) — `DELETE /api/user/account` cascade delete + Danger Zone UI in Reader Settings |
| Trending page (#20) — `/trending` with time filters, rank badges, sidebar nav link; `publishedWithinDays` param added to `/api/search` |
| Font-family support in editor (now #111) — TipTap FontFamily extension, curated dropdown in BubbleToolbar, Google Fonts loaded globally |

## ✅ Done (May–June 2026 — Overhaul + Achievements)

| Task |
|------|
| **Phase 0 (Foundation):** Zero type errors (`ignoreBuildErrors` removed). DESIGN.md tokens wired into Tailwind config. `src/components/ui/` library: Button (4 variants), Card, Badge (6 variants), Skeleton (3 shapes), EmptyState. Zero `window.location.href` — all SPA via `router.push()`. Security scan — no exposed secrets in docs. |
| **Phase 1 (Reader):** Server-rendered homepage (auth before paint). FeedCard split into StoryCard (presentational) + FeedCard (actions). Story cards rebuilt with cover art + ui/Badge. ChapterHeader extracted, reading width enforced per DESIGN.md. |
| **Phase 2 (Creator):** Creator dashboard server-rendered (auth + Prisma prefetch). Works management table with ui/Badge statuses. Editor: 79 console.log stripped, DRAFT badge, dark mode. Dead CreatorDashboard.tsx removed. |
| **Phase 3 (Polish):** Comments: 10 console.error stripped, dark mode, ui/Skeleton + ui/EmptyState. Glossary aliases fixed (DB SELECT + response mapping + reader regex matching). Content API fixed for English (no more null content). Reader CSS: subtle dotted underline, no hyperlink look. Loading states: ui/Skeleton + ui/EmptyState on profile, library, subscriptions. Living World: ON HOLD (code preserved). |
| Gutenberg import pipeline — 6 files + admin API route. Full 12-step pipeline with AI glossary + characters. Idempotency tags. |
| Smart paste pipeline — `html-to-blocks.ts` (324 lines). Google Docs/Word HTML → ContentBlock[] on paste. |
| Continuous scroll reader — `ContinuousScrollReader.tsx`. IntersectionObserver infinite loading + chapter-tracking URL updates. |
| Achievement system full wiring (#100-104) — Founding Creator check, First! reader window, glossary milestones (10/25/50/100), character milestones (25/50/100), contribution points. 17 trigger points across publish, glossary, characters, comments, views. All fire-and-forget. **Dec 2026 fix:** founding gate counted all published sections (883 with Gutenberg → unreachable) → now counts badge holders (<100); editor PATCH publish now runs chapter milestones + first-reader window; window row no longer uses `userId:'system'` (FK violation); seeded missing milestone achievements (glossary 25/50/100, characters 50/100, first_reader). Verified live — badges/points render on profile. Reader UI still doesn't auto-call claim-first-reader. |
| Translation persistence fixed — upsert on unique key, FK bug fixed. Rate limiting (20 req/hr/IP). Chunking for >50 blocks. |
| Translation suggestions + voting + auto-promote (ratingCount ≥5 + avgQuality ≥4.0). |
| Comment system unified — BlockComment → Comment migration, all 8 API routes using prisma.comment. |
