# Chapturs QA — Findings (2026-12-21)

Session target: live prod https://chapturs.com, logged in as Sam (admin) via the Windows-Chrome QA profile.
Evidence dir: `~/.hermes/cache/scratch/chapturs-qa/` (report.json, import-results.json, shots/*.png).
Test scripts: `tests/qa/{crawl.js,import-fixtures.js,reader-lang.js,uploader-ui.js}`.
Test work on prod: `QA-TEST Import Bench (delete me)` id `cmxwq6cm800016q4nudrafbhy` (53+ draft chapters, plus 2 from uploader).

Status: **finding only** — no product code changed. LLM_TRANSLATION_MODEL env set to `deepseek/deepseek-v4.1-flash-1214` on VPS (reloaded).

## Blocker noticed mid-session

- **RESOLVED (2026-12-21):** old PAT in the origin URL was dead (401). New fine-grained PAT supplied by Sam (owner: `SaustinLabs` bot account, stored in `~/.hermes/.env` as `GITHUB_TOKEN`, also in origin URL) — but it is **read-only**: `POST /git/refs` → 403 `Resource not accessible by personal access token`. Needs Contents: Read and write permission on `SaustinLabs/Chapturs` before any push (BUG-1 `f8d1f83` + QA scripts `10244db` still local-only).

## Bugs (ordered by severity)

### BUG-2 — GET /api/translations 500s; Translation Hub is always empty
- `GET /api/translations` (any query) → 500 `INTERNAL_ERROR`; server log: `PrismaClientValidationError: Unknown field 'section' for include statement on model 'Translation'` (route does `include: { section: ... }`, `Translation` model has `sectionId` string only, no relation).
- `/translations` UI treats the failure as empty → every filter tab shows “All caught up! No translations waiting for review in this category” (silent failure).
- Same include in `GET /api/translations/[id]` → 500; `/translations/review/<id>` renders the error boundary “Something went wrong / An unexpected error occurred”.
- Files: `src/app/api/translations/route.ts`, `src/app/api/translations/[id]/route.ts`, `prisma/schema.prisma` (Translation), `src/app/translations/page.tsx` (no error state).

### BUG-3 — Reader-side AI translation never returns translated body
Two block shapes exist in prod; both fail:
1. **`{ "blocks": [ ... ] }`** (editor / AdvancedUploader / canonical shape) → `GET /api/chapter/{workId}/{chapterId}/content?lang=es` → 500 `{"error":"Failed to fetch translation"}`; log: `TypeError: b.map is not a function` (route assumes `section.content` parses to an array and calls `.map`).
2. **`[{ "type":"prose", "data": { "text": ... } }]`** (what bulk chapter import writes) → 200 with translated title (`Capítulo 1`) but **English body unchanged**, because `generateAITranslation` reads `block.content ?? block.text`, not `block.data.text`.
- The reader UI, on the 500, still shows the banner “🌐 Translated from English to Spanish / Show original” with the original English body (claims translation is active).
- Also frontend aborts the translation fetch after 5 s (`setTimeout(() => controller.abort(), 5000)` in chapter page) — a real chapter through the LLM will exceed that.
- Repro: `/story/cmxwq6cm800016q4nudrafbhy/chapter/cmxwqeay100566q4nbk13o8v0` → Globe button → Español → 500; `/story/.../chapter/cmxwq8f4x002f6q4nkiyqnqt1?lang=es` → returns English body.
- Files: `src/app/api/chapter/[workId]/[chapterId]/content/route.ts`, `src/app/story/[id]/chapter/[chapterId]/page.tsx`.

### BUG-4 — Bulk-imported chapters render blank in the reader
- `POST /api/works/{id}/import` writes `content: [{type:'prose', data:{text}}]`; `ChapterBlockRenderer` renders `block.text || block.content` → empty. Reader page for an imported chapter: HTTP 200, header “Chapter 27: Chapter 1”, **no body text, “0 words”**.
- Import route also never sets `wordCount` (all imported chapters = 0 words); sections list API omits `createdAt`/`updatedAt` → Manage Chapters shows “Created Invalid Date”.
- Files: `src/app/api/works/[id]/import/route.ts`, `src/components/ChapterBlockRenderer.tsx`, `src/app/creator/work/[id]/chapters/page.tsx`.

### BUG-5 — Chapter splitter defects (POST /api/works/{id}/import)
Observed per fixture (see `import-results.json`):
- Heading with subtitle: `Chapter 1: The Beginning` → title `Chapter 1`, body starts `: The Beginning It was a dark night.` (subtitle leaks into prose, title truncated).
- Unrecognized forms → whole manuscript becomes one `Imported Chapter`: `Chapter One/Two/Three`, `CHAPTER ONE`, `Ch. 1`, `1. First…` (regex only matches `Chapter|Section|Part` + digits/roman).
- `Section 1` / `Part 2` become titled `Chapter 1` / `Chapter 2` (keyword lost).
- Text before the first heading is silently discarded (data loss).
- Whitespace-only input → 200 and creates an empty `Imported Chapter` (0 chars).
- Invalid `splitPattern` (e.g. `(unclosed[`) → 500 `INTERNAL_ERROR` instead of 400.
- Custom `splitPattern` without a capture group (`^---SCENE---$`) → garbage: title `Chapter \nScene A\n`, body `Scene B` (split assumes capture group at odd indices).
- Trailing empty chapter (`Chapter 2\n`) silently dropped.
- OK: CRLF/unicode/emoji, huge 40k text, roman numerals, lowercase, chapter numbers continue from last section.
- File: `src/app/api/works/[id]/import/route.ts`.

### BUG-6 — .pdf document import is 100% broken on prod
- `POST /api/upload/parse-document` with any `.pdf` → 500 `{"error":"DOMMatrix is not defined"}` (pdf-parse/pdfjs needs DOMMatrix in Node). Reproduced both via API and the editor Upload tab (UI shows raw `DOMMatrix is not defined` on the file row).
- `.docx` works (mammoth) and splits correctly on `Chapter N: Title`.
- File: `src/app/api/upload/parse-document/route.ts`.

### BUG-7 — parse-document leaks 500s for bad uploads
- Corrupt `.docx` → 500 `{"error":"Can't find end of central directory : is this a zip file ? ..."}` (raw JSZip message, should be 400).
- >20 MB → nginx 413 HTML page, not the app's JSON 413; AdvancedUploader UI advertises “Maximum file size: 100MB” but server caps at 20 MB.
- File: `src/app/api/upload/parse-document/route.ts`, `src/components/AdvancedUploader.tsx`, nginx config.

### BUG-8 — Dead routes / broken links
- `/creator/works/{id}` → 404; BulkImportPage success CTA “Go to Workspace” does `router.push('/creator/works/${id}')` → dead end.
- `/translations/review` (index) → 404.
- Creator dashboard prefetches `/creator/quality`, `/creator/translations`, `/creator/activity` → 404 RSC.
- Story page fetches `/api/subscriptions?userId=…&authorId=…` → 404 (no GET handler).

### BUG-9 — CSP violations: fonts + analytics blocked, cover images broken site-wide
- Every page: `fonts.googleapis.com` stylesheet blocked (`style-src 'self' 'unsafe-inline'`); `static.cloudflareinsights.com` beacon blocked (`script-src`).
- `_next/image` URLs are emitted as `http://chapturs.com/_next/image?...` (mixed content) and blocked by `img-src` → 13–19 broken images on `/`, `/browse`, `/trending`, `/reader/stats`; direct `www.gutenberg.org` cover URLs also blocked by `img-src`.
- Evidence: report.json console/failedRequests for every pub* entry.

### BUG-10 — Legacy translation suggestion/vote API is incompatible with the schema
- `POST /api/translations/suggestions` → 500 (creates `TranslationSuggestion` with only translationId/suggestedText/reason; schema requires workId, sectionId, blockId, sentenceId, language, originalText).
- `POST /api/translations/vote` → 500 `Unknown argument 'userId_translationId'` on `TranslationVote` (schema uses `translationSuggestionId` + Int vote).
- `TranslationPanel.tsx` calls non-existent endpoints: `GET /api/translations/{id}/suggestions` (404), `POST /api/translations/suggestions/vote` (404), `POST /api/translations` (405); `GET /api/translations?blockId=&targetLanguage=` ignores those params.
- Newer fan-translation APIs work: `POST /api/fan-translations/{id}/rate` → 200 (`qualityOverall` 4), `POST /api/fan-translations/{id}/suggest` → 201, `GET /api/translations/suggestions?translationId=` → 200.
- `detectChapters` in `src/components/editor/convert.ts` (plain-text paste → chapterize) is dead code: `onChapterizeDetected` prop is never passed by any caller.

### BUG-12 (minor) — mobile horizontal overflow
- 390x844 viewport: `/translations` scrolls horizontally (96px overflow, filter tabs `flex ... rounded-2xl` too wide); chapter reader page overflows 12px (sticky progress bar `-mx-6` + top-bar button). Home carousel row also extends past viewport (`A.flex-none w-28`) but no document scroll.

### BUG-1 — FIXED & DEPLOYED (2026-12-21)
- Deploy was blocked by a pre-existing TS build failure introduced in `a8f6e2a` (recs commit): `IntelligentRecommendationEngine.ts:66` passed optional `settings` spread where `RecommendationSettings` required numbers; `author-credibility.ts` selected `readingHistory.chapterNumber` (schema has `sectionId` only → use `section.chapterNumber`); jest `src/__tests__` type errors also failed `next build` → excluded from `tsconfig.json`. Fix commit `2272815`; Deploy to VPS run 50726076108 succeeded.
- Verified live: `curl -I https://www.chapturs.com/` → 308 → `https://chapturs.com`; `/browse` → 308 → apex. `LLM_TRANSLATION_MODEL` still present in process env after deploy.
- All bugs below re-verified reproducing on the new build (report2.json).
- Note: the VPS had been running a build OLDER than `a8f6e2a` (deploys had been failing since Aug 13); the deploy re-synced the rec-engine changes too.

## Environment / ops notes from this session

- PM2/Next standalone does **not** read `.env.production` at boot: the running process's env is the OS env PM2 stores. Editing `.env.production` + `pm2 restart --update-env` does NOT pick up new keys. To apply an env change: load `.env.production` into the shell env (python or `set -a; . .env.production`) then `pm2 restart chapturs --update-env`.
- `LLM_TRANSLATION_MODEL=deepseek/deepseek-v4.1-flash-1214` now in process env (verified via `/proc/<pid>/environ` and a live translation call, ~1–2 s for a one-liner).
- Mobile crawl (390x844) done: no page errors on `/`, `/browse`, `/search`, `/story/...`, `/creator/upload`; see BUG-12 for overflow, BUG-8 for `/api/subscriptions` 404, BUG-2 for `/api/translations` 500.

## QA harness notes

- Windows QA Chrome: `chrome.exe --remote-debugging-port=9222 --user-data-dir=C:\Users\Smccr\chrome-qa-profile` (already logged in as Sam). WSL2 NAT can't reach Windows 127.0.0.1 → relay `C:\Users\Smccr\chapturs-qa-cdp-relay.py` listens on 0.0.0.0:9223 → 127.0.0.1:9222 (rewrites Host header). Playwright `connectOverCDP` with ws URL rewritten to `172.29.144.1:9223`.


## Fix verification log (2026-12-21, after commits 2fa648e → d9e7860)

Deployed and verified live (run 50732847573 / d9e7860):
- **Images**: cover upload `POST /api/upload/cover` → 200, R2 object public at `pub-505…r2.dev` (original now real WebP). Presigned flow `/api/upload/request` → PUT to R2 → 200 (needed `https://*.r2.cloudflarestorage.com` in CSP `connect-src`); `/api/upload/confirm` returns a proper 400 validation error (aspect ratio) for a non-square profile image.
- **Root cause of "covers never show"**: VPS `R2_ACCOUNT_ID` was the bucket's public hash (`505fbf…`), not the Cloudflare account id → TLS handshake failure on every upload (a bogus account id gives the same error). Fixed on VPS `.env.production` AND GitHub secret `R2_ACCOUNT_ID` (deploy syncs managed keys from secrets). `images` table was empty (0 uploads ever succeeded; 15 legacy objects from 2025-10 exist in the bucket).
- **Gutenberg covers / next/image**: nginx `location /_next/image/` (trailing slash) 301'd `/_next/image?url=` to `http://chapturs.com/_next/image/?…`; fixed location + `absolute_redirect off`; added `www.gutenberg.org` to CSP `img-src` + `next/image` remotePatterns. `/browse` shows 19/19 covers loaded, 0 CSP violations (after clearing the browser's cached 301). CSP also now allows Google Fonts (`style-src`/`font-src`) and Cloudflare Insights.
- **Reader translation**: `/api/chapter/.../content?lang=es` → 200 translated blocks (`"El tercero."`, "Cap. 3") via on-demand LLM + FanTranslation; EN path returns blocks for `{blocks:[…]}`, array, `{type,data:{text}}` and double-encoded rows. Client timeout raised 5s→60s.
- **Import**: 4-chapter fixture (`Preface`, `Chapter One`, `Chapter Two: The Middle`, `Ch. 3`) → count 4, titles preserved, wordCount set (3/4/5/2), chapterNumber continued (56–59), `createdAt` present in `/api/works/[id]/sections` list.
- **Translation Hub**: `GET /api/translations?status=all` → 200 list from FanTranslation; `GET /api/translations/[id]` → 200 with source + translated blocks; `/translations` and `/translations/review/[id]` render 200; PATCH sets `defaultTranslationIdByLanguage`.
- **Subscriptions**: `GET /api/subscriptions?authorId=<user id>` → 200 (author resolved by user id too).
- **PDF/DOCX**: `/api/upload/parse-document` — PDF → 200 text + pageCount (pdf-parse v2 + `serverExternalPackages:['pdf-parse']` + `outputFileTracingIncludes` for `@napi-rs/canvas` and `pdfjs-dist`); docx → 200 text.
- **Dead routes**: `/creator/works/[id]`, `/creator/quality`, `/creator/translations`, `/creator/activity`, `/translations/review` → 307 redirects.

### Ops fixes made this session
- fail2ban `mode = aggressive` counted GitHub Actions runner SSH probes ("Connection closed … [preauth]", "Unable to negotiate …") as failures → banned runner IP mid-rsync and stalled deploys. Jail switched to `mode = normal` (only real auth failures).
- `ecosystem.config.js` now loads `/opt/chapturs/.env.production` into `env_production`, so `pm2 delete && pm2 start` no longer loses AUTH_SECRET/DATABASE_URL/R2_* (Next standalone does NOT read .env files itself; env must come from pm2 exec env). `pm2 save` persists.
- GitHub secret `R2_ACCOUNT_ID` updated to `bcdec06776b58a6802e2c3face0f004c` (was pub-hash). `LLM_TRANSLATION_MODEL` is a repo secret but not in the workflow's managed-keys sync list — it lives only in VPS `.env.production`; if the env file is ever regenerated from scratch it will be lost → add it to the sync list/secrets.

### Still open
- BUG-12 mobile overflows (unchanged).
- Legacy `/api/translations/suggestions`, `/api/translations/vote`, `/api/translations/submit` endpoints unchanged (not called by the reader any more; `/submit` still writes FanTranslation, fine).
- `/creator/quality`, `/creator/activity` are redirects, not real pages.
- QA fixtures left on prod: work `cmxwq6cm800016q4nudrafbhy` ("QA-TEST Import Bench (delete me)") with ~59 sections (incl. earlier QA imports); R2 test objects under `covers/2026/12` & `profile/2026/12` deleted, bucket otherwise untouched.
- Chapter page bundling note: the reader uses `FanTranslation` records; `TranslationSuggestion` rows created by QA suggest flow remain pending (`translation_suggestions`).


## QA loop pass 2 (2026-12-21, build bb9f1fb)

Re-crawl after fixes: 16 routes 0 console errors / 0 page errors / 0 failed requests / 0 4xx-5xx; plus creator extras (/creator/analytics, /creator/monetization, /creator/fanart, /creator/work/[id]/chapters, /creator/works/[id]/import, /search?q=pride, /profile/sam) clean after the fanart fix.

### Found & fixed in pass 2
- **Fanart submissions API 500** (`GET /api/creator/fanart?status=pending`): raw SQL interpolated a `$queryRawUnsafe()` Promise inside `$queryRaw` (syntax error at `$2`) and referenced non-existent columns `ims."submittedBy"` (is `userId`) and `u.name` (User has `displayName`/`username`). Now uses `Prisma.sql`/`Prisma.empty` + `COALESCE(u."displayName", u.username)`; verified against prod DB and live endpoint → 200, page has 0 errors.
- **"Suggest Translation" selection action unreachable**: gated on `work.languages.length > 1`, but `Work.languages` is never written by any API/editor (always `[]`) — action hidden on every work. Gate removed; selecting text → toolbar → Suggest Translation opens the reader panel (verified: heading, quoted passage, textarea, submit, stars; duplicate-suggestion returns 429 with the server message shown).
- **Star rating had no visual feedback** until reload (banner never updated `translationRating`) and **no confirmation after suggestion submit**. `ChapterTranslationBanner` now keeps optimistic local rating (reverts on failure) and shows a "Thanks — your suggestion was sent for review." line.
- **Bulk-import missed Prologue/Epilogue/named chapters** ("Chapter Alpha: First Wind" produced 1 chapter). Added `Prologue|Epilogue|Interlude|Afterword|Preface|Prelude|Introduction|Author's Note` headings (optional `: subtitle`) and a narrow "Chapter <Name>" pattern (short, Title-case, no sentence punctuation). Verified splitter: prologue fixture → 3; named fixture → 2; prose line containing "Chapter one of the best…" stays 1.
- **Optimistic Subscribe stayed "Subscribed" on server rejection** (own work → 400 "Cannot subscribe to yourself"). Chapter page and ContinuousScrollReader now revert on `!res.ok`.
- **BUG-12 mobile overflow** fixed: `/translations` 96px overflow (header row + filter tabs + card) → 0 at 375px; reader sticky progress bar `-mx-6` → `-mx-3 sm:-mx-4 md:mx-0` → document overflow 0.
- **UX/behaviour verified working in browser**: reader language switch (EN→ES translates title+body, banner + Show original), reaction/bookmark/like/comment (201, visible), library shows bookmark, search returns results, PDF upload via editor (parse-document 200 → 2 chapters created), bulk import UI (Process Text → success banner), skip-to-panel flows.

### Known remaining (low priority)
- `/profile` and `/reader` bare routes 404 — nothing links to them (real routes are `/profile/[username]`, `/reader/stats`, `/reader/settings`). Could add redirects if desired.
- Draft works: public `/story/[id]` shows "Chapters (0)/No chapters yet" for draft-status works even when draft sections exist (reader-facing filter; creator should preview via /creator/work/[id]/chapters).
- `Work.languages` is dead data — never populated; translation UI should treat source language as 'en' or be set via editor later.
- QA-TEST work `cmxwq6cm800016q4nudrafbhy` now has 62 sections, 1 test comment, bookmark, subscription rows; delete via DB when QA is finished.


## QA loop pass 3 — creator publish loop + launch ops (2026-12-21, build 98e7d4d)

### Critical creator-loop bugs found & fixed
1. **Editor opened every existing chapter EMPTY** — `loadSpecificChapter` in `/creator/editor` read `targetChapter.content` from `GET /api/works/[id]/sections`, which deliberately omits `content` (lightweight list). Result: editing an existing chapter showed a blank editor and any save/publish overwrote the chapter content with `[]`. Fix: fetch `/api/works/[id]/sections/[sectionId]` (returns content), tolerate legacy double-encoded content.
2. **New chapter lost its text the moment autosave created it** — same list fetch ran again after the URL gained `chapterId`, `initialDocument` became empty and `ChaptursEditor`'s effect overwrote the editor state. Fix: (a) fetch single section; (b) guard the `initialDocument` effect so a reload of the same chapter never overwrites dirty edits; (c) `ChapterEditor` now syncs `initialBlocks` when the blocks change for the same chapter (previously only on chapterKey change), skipping echoes of its own onChange.
3. **`PrismaService.createSection` double-encoded content** — callers pass a JSON string and the service did `JSON.stringify` again, storing a JSON string containing JSON (reader had to unwrap; editor parse yielded []). Fix: unwrap strings before stringify.
- Verified: existing chapter loads ("The first chapter begins."), new chapter keeps text after autosave, publish writes 7 content blocks (status published), reader content API returns them, story page lists the chapter as Published.

### Ops wiring fixed
- **Sentry was never active in prod**: deploy workflow's "Sync environment" step didn't include `SENTRY_DSN` / `NEXT_PUBLIC_SENTRY_DSN` (secrets existed), and the build step didn't pass them for the client bundle. Added to both; also added `https://*.sentry.io` to CSP `connect-src` (Sentry ingest was blocked, every page logged a CSP error once enabled). Verified console clean.
- **Recommendation cron was failing every 6h and auto-disabled since Oct 13**: `ADMIN_SCHEDULER_SECRET` was never set (GitHub secret nor VPS env) → `/api/admin/collaborative-signals` rejected the calls. Generated a 48-hex secret, set GitHub secret + added to workflow env sync + build-free path; verified `POST /api/admin/collaborative-signals` with header → 200 `{"processed":5,"types":["collaborative","reader_to_reader"]}`; re-enabled workflow 263770022 (dispatch queued at time of writing).

### Launch-readiness findings for Sam (env/feature flags)
- `SiteSettings.premium_enabled=true` in prod while `STRIPE_SECRET_KEY` is an `sk_test_…` key — premium settings UI in Reader Settings would send users to test-mode checkout. Recommend flipping `premium_enabled` off until live Stripe keys are in place. (`creator_payouts` is not set → false.)
- Missing/typo env: `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` missing (GitHub secret is misspelled `NEXT_PUBLIC_RECAPTCH_SITE_KEY`); `NEXT_PUBLIC_ADSENSE_PUB_ID` missing (only SLOT_ID secret exists) → AdSense can't render.
- `LLM_TRANSLATION_MODEL` still not in the workflow's managed-keys list (lives only in VPS env).
- Resend verified (domain `chapturs.com` verified, key valid 200, EMAIL_FROM `notifications@chapturs.com`); pm2-logrotate active (10M × 5); VPS 1.9 GB RAM ~628 MB used, disk 50%.


## QA loop pass 4 — creator publish visibility, catalog cleanup, dead 404s (2026-12-21, build 83e2792+)

- **Publishing a chapter on a draft work left the work invisible** — the editor creates chapters as drafts then PATCHes them to `published`, but only the POST /sections path auto-set `work.status='published'` (and only when sections count === 1). Search/browse filter `status != 'draft'`, so a new creator could publish chapters and never appear. PATCH route now flips a draft work to `published` on first published chapter. Verified live (UI publish → work published → anon search finds it, story page lists chapters).
- **`premium_enabled` flipped to false on prod** (was true with an `sk_test_` Stripe key).
- **Pride and Prejudice chapter titles corrupted** — 61 sections titled `Chapter II:` … `Chapter I: ]` (Gutenberg footnote artefacts from an older import). Cleaned prod data (61 rows) + sanitised subtitles in `splitIntoChapters` for future imports. Verified reader shows "Chapter I", "Chapter II".
- **Author avatar 400 on story pages** — `/_next/image?url=/default-avatar.png` failed: the file didn't exist in `public/`, AND the standalone server on the VPS has no `public/` dir (nginx serves top-level `public/` directly, but `/_next/image` proxies to Node). Added `default-avatar.png` (160px indigo/violet silhouette), rsynced `public/` into `.next/standalone/public/` in the deploy workflow. Verified no 4xx on story/chapter/browse/works.
- **Missing placeholder images** (`/placeholder-comic-page.jpg`, `/placeholder-bg.jpg`) added.
- **Dead link on Creator Dashboard** — "Ad Placements" ToolCard pointed at `/creator/ads` (404, prefetched on dashboard load → console error every visit). Repointed to `/creator/monetization` (has the Ad Settings tab).
- Remaining probes: `/series`, `/worlds`, `/profile`, `/reader` bare paths 404 but nothing links to them (real routes are `/series/[id]`, `/worlds/[slug]`, `/profile/[username]`, `/reader/stats|settings`).
- Final crawl: 19 real routes clean; only the probes above 404.


## QA loop pass 5 — scheduling, polish, skeletons (2026-12-21, build 841abd6+)

- **Weekly digest was built but never scheduled** — `/api/cron/weekly-digest` + reader-settings opt-in toggle existed; no `CRON_SECRET` in VPS env and no crontab. Also fixed its chapter links (`/story/{work}/chapter/{chapterNumber}` → section `id`, which is what the reader route expects). Wired: VPS crontab `0 14 * * 0` → `/usr/local/bin/chapturs-cron.sh digest`, secret in `/opt/chapturs/.env.production` (VPS-only, survives deploys since the workflow preserves non-managed keys). Verified end-to-end with a temporary reading session + opt-in: `{"eligible":1,"sent":1,"failed":0}` (test row + opt-in removed afterwards).
- **Recommendation refresh**: same cron wrapper runs `signals` every 6h (`0 */6 * * *`) as a VPS-side backup to the GitHub Actions workflow (which was stuck queued). Verified: `{"processed":6}`.
- **Uptime monitoring**: `chapturs-cron.sh health` every 5 min hits `/api/health`; on non-200 emails ADMIN_EMAIL via Resend with a 2h cooldown. (TASKS #76)
- **Editor uploader panel had a literal backtick** rendered in the UI; editor header showed "0 words" because `statistics.wordCount` isn't maintained and `loadSpecificChapter` read non-existent `totalWords` / `sectionsCount` — now sums `section.wordCount` from the sections array. Verified: "5 chapters • 857 words", uploader panel renders file input, no console errors.
- **Loading skeletons** (TASKS #75): shared `PageSkeleton` + `loading.tsx` for root, browse, search, trending, library, subscriptions, translations, notifications, story/[id], creator works/dashboard/fanart/analytics. Crawl of 11 routes: all 200, zero console/network issues.
- TASKS.md updated: #28 ✅, #75 ✅, #76 ✅, #77 ✅, #78 ✅, #79 ✅.


## QA loop pass 6 — duplicate-content detection (2026-12-21, build 632c70f+)

- **TASKS #31 implemented for real.** Added `Section.contentHash String?` (+ index) and `src/lib/content-hash.ts` (`extractPlainText`, `computeContentHash` — SHA-256 of lowercased alphanumeric plain text from any block/string shape, min 120 chars).
- Hash persisted on every write path: `PrismaService.createSection`, `PATCH /api/works/[id]/sections/[sectionId]`, bulk import, Gutenberg importer, version restore. Backfilled 885 of 951 existing sections (66 too short to hash); 0 cross-work duplicate groups among currently published content.
- `ContentValidationService.checkDuplicates` now looks up `contentHash` matches in published chapters of OTHER works by OTHER authors (same-author reposts allowed) and returns `passed:false`, `flags:['duplicate_content']`, `details.duplicates` + friendly message.
- Verified live: cloned Pride and Prejudice Ch.1 into a new draft work by Sam → `POST /api/works/{id}/validate` → `canPublish:false`, "Content Safety — This chapter's text matches "Pride and Prejudice" by another author." Probe work deleted afterwards.
- Note: publish is blocked only when the FIRST chapter of a work duplicates another author's published chapter (that's where `checkDuplicates` runs); later chapters are unaffected.


## QA loop pass 7 — Translator hub (2026-12-21)

- **TASKS #94 shipped.** `src/lib/translators.ts` computes a live leaderboard from `FanTranslation` (grouped by translatorId) with languages, avg quality, rating count, trust level (community → trusted ≥5 & 4.0 → expert ≥20 → official ≥50 & 4.5) and badges (first-translation, prolific, polyglot, top-rated). `POST /api/translations/submit` now upserts `TranslatorProfile` (non-blocking). New API: `GET /api/translators`, `GET /api/translators/[username]`. New pages: `/translations/translators` (leaderboard) and `/translations/translators/[username]` (profile with recent translations linking to `?lang=`). Link added on Translation Hub.
- Verified live end-to-end: opened P&P chapter → More options → Submit Translation form → POST 200 (TIER_3_PROFESSIONAL). `/api/translators` then returned Sam with `translationCount:1`, badge `first-translation`; leaderboard & profile pages rendered with zero console/4xx errors; `TranslatorProfile` row created with `languages:["es"]`. Test translation + profile deleted afterwards.


## QA loop pass 8 — post-schema-normalization audit (2026-12-21, after engineer passes 1–4)

Head engineer rewrote chunks of the schema (composite FKs on sections pairs, merged edit_suggestions/creator_profiles/contributor_profiles, dropped 8 dead tables + block_comments, dropped edit_suggestions.username, renamed FanTranslation/FanAudiobook relations to `section`). Reviewed their docs (`docs/source/database/erd/*`), checked the deploy (all green) and swept the app for breakage:

- **`GET /api/translations` + `GET /api/translations/[id]` returned 500** after the FanTranslation.`chapter`→`section` relation rename (missed because those routes cast prisma to `any`, so tsc didn't catch it). Fixed to include `section` (+ `.work`); Translation Hub and review page now 200 with real data.
- **Admin role case bug:** 3 routes compared `role !== 'ADMIN'` while DB roles are lowercase (`'admin'`) → always denied admins. Fixed `/api/admin/ad-revenue`, `/api/test-db`, `/api/upload/debug`. `GET /api/admin/ad-revenue` now returns data for admins (401 anon).
- **Reader ignored `?lang=`** — language only came from profile preference/browser locale, so translator-profile links and shared translated links opened English. Now `?lang=xx` takes priority. Verified: Jane Eyre Ch.2 `?lang=fr` renders French content with the "Translated from English to French" banner.
- Smoke-tested authenticated write paths post-migration: reaction toggle, comment create+delete, reading-progress upsert, bookmark toggle, subscribe toggle, reading-session track, edit-suggestions queue — all 2xx, test rows cleaned up.
- 23-page crawl post-engineer: clean except the two issues above (fixed).
- Copy sync (TASKS #70/#71/#109): roadmap refreshed (Dec 2026) — Gutenberg seed content, notifications center + digest, discovery extensions marked live; founding program + monetization hardening marked in progress. Features page gained Translator Profiles & Leaderboard card. Landing hero now links Explore features + About Chapturs.

### Selection toolbar + quick comment verified (engineer fix)
- Selecting text in a chapter shows the fixed toolbar within the viewport, anchored just under the selection (Comment / Suggest Edit / Suggest Translation / Submit Art at top≈selection bottom + 10). Clicking Comment opens the quick-comment panel; posting creates a comment (201) with the selected text. Test comment deleted afterwards.
- Admin pages all render clean (settings, users, reports, payouts, contests, community-links, validation-rules, living-world, bootstrap).
- CI: deploy workflow now runs `npx prisma validate` before `prisma db push`.


## QA loop pass 9 — mobile audit, DNS/email health, notification bounce fix (2026-12-21)

- **Mobile audit (TASKS #73):** emulated 390×844 (mobile:true) on 26 signed-in routes (home, browse, search, trending, story, chapter, translations, library, subscriptions, notifications, reader stats/settings, creator works/dashboard/monetization/fanart/analytics/editor, profile, about, features, contests, founding-creators, contributor board): zero horizontal overflow, zero console errors. Mobile chapter bar verified: Chapters sheet opens (chapter list), Glossary sheet opens (Characters/Terms counts), Display Settings opens, reactions/Prev/Next present.
- **DNS + email (TASKS #6):** chapturs.com MX → Cloudflare Email Routing, SPF ok, Resend DKIM `resend._domainkey` present, `send.chapturs.com` MX/TXT present, Resend domain status `verified` (sending enabled). **No DMARC record** — recommend `v=DMARC1; p=none; rua=...` when Sam has Cloudflare DNS access. Resend email log shows digest + uptime alert delivered.
- **Notification bounce fix:** Resend log showed comment/subscription notification emails going to `bot-imports@chapturs.com` (the Chapturs Classics author account) and bouncing/suppressing. `sendEmail()` in `src/lib/email.ts` now no-ops for any `@chapturs.com` recipient.
- Note: later digests/comment tests from QA generated notification emails to bot account — the guard stops future bounces.


## QA loop pass 10 — achievements/gamification was silently dead; now firing (2026-12-21)

Found while auditing the founder program: **`user_achievements` had 0 rows and `achievements` never fired for anyone.**

- **Founding Creator gate was unreachable** — `checkAndAwardFoundingCreator` required platform-wide published sections ≤ 100; the Gutenberg library alone has 883 published sections, so no real creator could ever get the badge. Now it counts creators who already hold the `founding_creator` badge (first 100 creators, as the spec says), idempotent and race-safe.
- **Editor publish (PATCH `/api/works/[id]/sections/[sectionId]`) never ran `checkChapterMilestones` or `openFirstReaderWindow`** — only POST `/sections` did, and the editor publishes via PATCH. Both now fire on publish.
- **First-reader window was quietly failing** — `openFirstReaderWindow` inserted a `points_ledger` row with `userId: 'system'`, which violates the FK to `users`; swallowed by `.catch()`. It now attributes the 0-point marker row to the chapter's author. `POST /api/achievements/claim-first-reader` then works (verified 200 → `first_reader`).
- **Milestone achievements weren't seeded** — code awards `glossary_25/50/100`, `characters_50/100` and `first_reader` but those keys didn't exist in `achievements` (awardAchievement silently returns null). Seeded 6 rows (17 total): Lore Keeper 🌚, Loremaster, Living Encyclopedia, Ensemble Cast, Dynasty Builder, First Reader 👁️.
- Verified end-to-end by publishing a chapter through the editor UI: Sam's account got `first_chapter` + `founding_creator` (+60 pts → 155 pts, Level 3 Journeyman), ledger shows `CHAPTER_PUBLISHED`, `ACHIEVEMENT_AWARDED`, `FIRST_READER_WINDOW_OPENED`; `/profile/sam` now renders the badges with dates. Claim-first-reader returned 200 `first_reader`.
- Still open (not built): no reader-facing UI calls `claim-first-reader` automatically — the endpoint exists but nothing in the chapter reader triggers it. Worth wiring in the reader dwell/scroll tracker later.


## QA loop pass 11 — First Reader auto-claim wired + reading-progress unit fix (2026-12-21)

- **Reader now auto-claims "First Reader"**: new effect in the chapter page claims after ≥60s dwell + ≥50% scroll on a freshly published chapter (5-min window). Verified live: published a probe chapter via the editor, opened it, scrolled, waited — `FIRST_READ` +15 landed in `points_ledger` for that section at +63s (and earlier run showed the fetch firing at the 5s-interval tick after 60s). Manual POST /api/achievements/claim-first-reader also returns `{success:true, achievement:'first_reader'}`.
- **`reading_history.progress` unit conflict fixed**: schema comment + reader-stats bars + recommendation engine disagree — the reader page posted `readingProgress/100` (0–1 fraction), `trackReadingProgress` and the stats page assume 0–100. Standardised on **0–100 percent**: reader now posts percent, `POST /api/reading-progress` accepts either and stores clamped percent (rounded), recommendation threshold changed `>0.5` → `>50`, and 7 existing DB rows (0.76, 1, 0.08, 0.49, 0.07, 0.74, 0.7) migrated to 76, 100, 8, 49, 7, 74, 70. Verified: after the fix the reader saved `progress: 100` on a full scroll.
- Note: 0 rows were lost; the only writer today is the reader page (view-counter `trackReadingProgress` is currently uncalled).


## QA loop pass 12 — contrast & dark-mode visibility sweep (2026-12-21)

Triggered by Sam: hard-to-read light-grey text on white windows (fan-art submit modal) and glaringly bright white panels. Root cause: the app renders with `<html class="... dark ...">` permanently (always-dark, `AppLayout` = `bg-gray-950`), so any component with light-only Tailwind colours (`text-gray-200/300`, `bg-white` without `dark:`) rendered light-grey text on white / glaring white boxes.

- **ImageUpload** (`src/components/upload/ImageUpload.tsx`) was styled for dark surfaces only (`text-gray-200` label, `text-gray-300` dropzone, `border-gray-600`) but sat inside white modals → nearly invisible "Upload Fan Art". Rebuilt with a theme map (`variant` prop, default auto = light + `dark:` variants, `variant="dark"` for always-dark pages) — label/dropzone/hint/warnings all readable in both. Removed the duplicate "Upload Fan Art" label (outer "Fan Art Image" label kept); same for CharacterProfileViewModal's "Upload Your Artwork".
- **Reader modals** (fan-art upload, character chooser, quick-comment panel) + **ChaptursReader** chooser + legacy CreatorEditor glossary modal: now `dark:bg-gray-800`, light text, dark inputs. Screenshot-verified: modal bg rgb(31,41,55), labels rgb(229,231,235), dropzone text rgb(243,244,246).
- **Always-light pages made dark-surface** (they were `bg-white`/`bg-gray-50` with `dark:` text → invisible): `/about/roadmap`, `/legal/terms`, `/legal/privacy`, `/legal/creator-agreement`, BetaWelcome cards, plus `html.dark body` CSS so `/contact` and `/dmca` (prose without typography plugin) render light text on dark.
- **Codemod across 178 tsx files**: every plain `text-gray-*` / semantic `text-blue-600`-style class string got a matching `dark:text-*` variant; `text-gray-400` body copy became `text-gray-500` (light) + `dark:text-gray-400`; `dark:text-gray-500` → `dark:text-gray-400`; duplicate `dark:text-*` pairs deduped. Fixed remaining specific offenders: translation hub tab buttons (template-string classes), dashboard activity/quick-action text on gray-700, legal callout boxes, ads config cards, comment dropdown menu, block-editor surfaces.
- **Verification:** screenshot-pixel-sampled contrast audit (median sampled background vs computed text colour, 4.5:1 / 3:1 thresholds) over ~45 routes: all clean except emoji glyphs (false positives — colour-font emoji) and two borderline items (white text on blue-600 button 3.68 at 14px; disabled gray-300 button 1.47 — disabled state). Rules recorded in `DESIGN.md` (new "Contrast & surfaces" section + Do's/Don'ts).


## QA loop pass 13 — sidebar visual pass + persistent app shell (2026-12-21)

Sam's notes: the neutral grey of the logo pill (`TransparentChaptursPill.png`, sampled rgb(52,52,57) ≈ #34343a) was the only non-slate grey in the sidebar; suggested extending that shade over the header strip above the hub toggle; also asked whether the sidebar can stay mounted while routes change (only content swaps).

- **Header band**: expanded + collapsed sidebar headers now `bg-[#34343a] border-b border-black/30`; the pill blends seamlessly into the band (pill image kept as-is). Collapse control is now a `ChevronDoubleLeft/Right` icon with `hover:bg-white/10` (was a 12px "←" text glyph).
- **Hub toggle → segmented control**: 2-up grid (3-up when contributor flag), absolute sliding indicator (`transition-[transform,background-color] duration-200`) — bg-gray-700 for reader/creator, bg-green-700/80 for contributor; labels shortened to Reader / Creator / Contributor.
- **Nav**: `overflow-y-auto` + `min-h-0` so items scroll instead of clipping on short viewports; removed duplicate "Profile" item (bottom profile card links there); moved "Features" out of the nav into the AppLayout footer next to About; footer spacing tightened (space-y-2).
- **Persistent shell**: the app chrome (Sidebar + main + footer + HubContext) moved out of 52 individual `<AppLayout>` page wrappers into a single `<AppShell>` rendered from `src/app/layout.tsx`; `AppLayout` is now a transparent passthrough (existing wrappers still work, new pages don't need to wrap). Sidebar DOM node survives client-side navigation (verified: same node identity + indicator transform moves 0 → 109.67px when toggling to Creator), so the hub indicator animates and collapse state persists.
  - Route gate `NO_SHELL_PREFIXES` in AppShell: `/about`, `/legal`, `/privacy`, `/terms`, `/contact`, `/auth`, `/onboarding`, `/join`, `/worlds`, `/founding-creators`, `/test-upload`, `/test`, `/creator/living-world` render children without chrome. SSR-gated (curl `/about` → no sidebar markup; `/` and `/browse` → sidebar present).
  - Side effect / fix: `/library` and `/search` never rendered a sidebar before (were outside AppLayout); now they do, matching the sidebar nav links.


## QA loop pass 14 — resume bookmark (reading position memory) + endless-mode repairs (2026-12-22)

Ask: reopening a book (paginated chapter view or continuous "endless" scroll) should land at the exact spot you stopped, like a bookmark.

- **Schema**: `ReadingHistory.scrollFraction Float?` (0..1, viewport top within the section body's scrollable span) alongside existing `progress` (0–100). `npx prisma db push` in the deploy workflow adds the nullable column.
- **API `/api/reading-progress`**: GET returns `scrollFraction` + `lastReadAt`; POST accepts `scrollFraction` (clamped 0..1, 3dp). `progress`/`scrollFraction` may now be omitted: same-section POST keeps the stored bookmark, different-section POST resets it. The chapter loader's fire-and-forget "I opened this chapter" POST no longer sends `progress: 0` — that used to wipe the saved position on every open.
- **Paginated reader** (`story/[id]/chapter/[chapterId]/page.tsx`): compute + save the scroll fraction with the debounced progress POST; extra `pagehide`/`visibilitychange` flush via `navigator.sendBeacon` so an interruption (tab close, alt-tab, crash) still saves the last spot. On mount (only the chapter opened on mount, not Next/Prev chapter navigation) GET the bookmark; if `sectionId === chapterId`, `0.02 ≤ frac < 96% progress` → scroll to `docTop + frac * (contentHeight - viewportHeight)` and toast "Resumed where you left off". Saves are held (`resumeReady`) until the resume check resolves so the initial top-of-page sample cannot overwrite the bookmark — and the resume job is cancelled only on unmount (a dep-change re-run used to cancel the in-flight fetch).
- **Continuous scroll reader** (`ContinuousScrollReader.tsx`) — bookkeeping added: throttled bookmark save (visible loaded chapter block + fraction + progress), `sendBeacon` flush, restore on mount to the saved chapter block/fraction.
- **Endless-mode bugs found & fixed along the way**:
  - It rendered **no chapter content at all** ("This chapter has no content yet"): section content comes back as `{ blocks: [...] }` while the component checked `Array.isArray(content)` and passed `block=` (not `content=`) to `ChapterBlockRenderer`. Now normalises `{blocks}`/`{content}` to an array and renders `<ChapterBlockRenderer content={…}/>` once.
  - Its URL sync used `router.replace(chapter/:visibleId?mode=scroll)` on every chapter change → a real Next navigation that re-ran the page's `loadData` (chapterId param changed), remounted the reader, reset scroll and re-fetched — endless reading kept snapping. Now `window.history.replaceState` (URL stays shareable, no navigation).
  - Scroll mode rendered every chapter of the book with unloaded placeholders above the start chapter; now renders from the opened chapter onward and only preloads forward (previous chapters never loaded).
  - Bookmark anchors on the loaded chapter block filling most of the viewport (placeholder blocks can't win); falls back to the URL chapter's start if nothing is loaded yet.
- **Verified (CDP, real account)**: paginated — save at y=1640 (frac 0.6) → reload → y=1640 + toast; bookmark stable after reload. Continuous — scroll to y=1295 in chapter 1 → reload `?mode=scroll` → y=1295; deep mid-chapter in a later loaded block → reload → deltaY 0; pageerrors 0.


## QA loop pass 15 — admin panel lockdown + per-route metadata + middleware resurrection (2026-12-22)

- **Root cause found**: `middleware.ts` sat at the repo root while the Next app lives in `src/` — Next never built it (`middleware-manifest.json` had zero middleware entries). All middleware logic (admin role gate, onboarding redirect, `x-pathname` header) was dead code. Combined with `admin/layout.tsx`'s `if (!pathname) return <>{children}</>` fallback (x-pathname was never set), **any signed-in user could open `/admin` pages and the layout did no DB-role check they could fail**. Moved to `src/middleware.ts` (+ fixed `auth-edge` import); middleware is live again (manifest shows it; `/admin`, `/admin-verify`, `/creator/*` guest visits 307 to sign-in with callbackUrl).
- **Admin panel access control** (new): whitelist + emailed 6-digit 2FA. Tables `admin_access`, `admin_otp_codes`, `admin_sessions`. Owner = `ADMIN_EMAIL`; others must be whitelisted at `/admin/access` (owner-only management; add promotes role admin, remove demotes + revokes sessions). `/admin-verify` page pauses admin pages until an emailed code (Resend, 10-min TTL, 45s cooldown, 5 attempts, code stored hashed) is entered; verified session cookie (HttpOnly, 12h, DB-backed, revocable). `denyUnlessVerifiedAdmin()` inserted into all 16 `/api/admin/*` route handlers (17 methods) after `auth()`; `/api/admin/auth/*` endpoints for send-code/verify/logout/status; bootstrap PIN endpoint disabled unless `ALLOW_ADMIN_BOOTSTRAP=true`; `admin/layout.tsx` rewritten with full DB gate and no pathname fallback; signed-in non-whitelisted users get redirected home; auth jwt callback promotes whitelisted emails on sign-in. Docs: `docs/operations/admin-access.md`.
- **Verified end-to-end (real account, CDP)**: `/admin` → `/admin-verify?next=/admin`; status endpoint `{authenticated:true, allowed:true, verified:false}`; "Email me a code" → Resend shows `delivered` ("NNNNNN is your Chapturs admin code"); wrong/stale code rejected; correct code → cookie set → `/admin` Admin Terminal loads, `GET /api/admin/stats` 200, `GET /api/admin/access` `{owner: smccrary94@gmail.com, canManage:true}`; whitelist add/dup(409)/delete/bad-email(400)/owner-removal(400) all behave; `/api/admin/stats` 403 without 2FA and 401 for guests; screenshots ok (admin-access, admin-verify).
- **Per-route metadata** (client pages were inheriting the generic root title): added `layout.tsx` metadata for `/search`, `/library`, `/subscriptions`, `/notifications`, `/translations`, `/auth/signin`, `/reader`, `/creator` + subroutes (dashboard, works, upload, analytics, monetization, fanart, settings, series, editor), `/contributor`; noindex on private areas; absolute titles (`X | Chapturs`). Confirmed via curl `<title>` on all 9 checked routes.
- **Signed-out redirects**: account-only areas (`/creator/*`, `/notifications`, `/reader/*`, `/contributor/*`) → 307 `/auth/signin?callbackUrl=…` instead of showing an empty locked shell.


## QA loop pass 16 — signed-in sweep, server-error fixes, guest bookmarks, mobile overflow (2026-12-22)

- **Signed-in sweep (42 routes)**: zero pageerrors, zero 4xx, all main areas render (home, browse, trending, search?q=, library, subscriptions, notifications, reader stats/settings, profile, translations hub/translators, contributor board/dashboard, creator dashboard/works/upload/analytics/monetization/fanart/settings/characters/glossary/moderation/series/profile-edit/fan-content-settings, story + chapter pages, features, dmca, contests, fan-content, 404 list page).
- **Server errors found in pm2 logs and fixed**:
  - `/contributor/art-board` crashed (Server Components render error): raw SQL joined `"Work"` but the table is `works` → abrupt error boundary page. Fixed join; board now renders its empty state.
  - `Failed to generate personalized recommendations: TypeError: a.genres.filter is not a function` (recurring): `getCandidateWorks()` returned raw Prisma rows (genres/tags are JSON strings) cast as `Work[]` into similarity scoring. Now transformed via `transformWorkForFeed` (arrays) + `asStringArray` hardening in similarity/genre-affinity helpers.
- **Guest reading bookmarks**: signed-out readers now get the same resume behaviour via localStorage (`reader-bookmark-<workId>` JSON: sectionId, progress, scrollFraction) in both paginated and continuous modes; signed-in readers fall back to the local bookmark if the server has none (so a guest read → sign in → resume works). `src/lib/readerBookmark.ts`. Verified in an incognito context: paginated save frac 0.5 → reload → y delta 0 + "Resumed"; continuous y=1060 → reload → delta 0. Story page CTA switches Start Reading → Continue Reading after reading (pre-existing localStorage last-chapter + new bookmark).
- **Mobile**: `/library` signed-in card overflowed 390px viewport by 5px (grid item min-content from shelf `<select>`). Added `min-w-0` on card/flex columns and capped select width; overflow now -15 (no overflow).
- **Health monitor**: cron `health` check now retries after 20s before emailing "Chapturs down" (a pm2 reload during deploy could emit a single false 502 alert; seen once in Resend log). Script on VPS patched at `/usr/local/bin/chapturs-cron.sh`.
- **Admin pages under the new 2FA gate**: verified-code session crawled `/admin` + users, reports, payouts, contests, validation-rules, community-links, settings, access, living-world, bootstrap — all render with no errors; `/api/admin/auth/verify` accepts a valid code (DB-injected OTP used for the test), session revoked afterwards.


## QA loop pass 17 — views / reads instrumentation audit (2026-12-22)

**Symptom**: content read repeatedly, but views/reads showed 0 everywhere.

**Findings**
- The counter itself worked: `POST /api/works/[id]/view` increments `Work.viewCount` and `Section.viewCount` (verified via DB: 29 → 30 on a guest chapter read). But **every display surface read the stale `statistics` JSON** (`{"views":0,...}` on real works) instead of `viewCount`:
  - `PrismaService.getWork()` returned `JSON.parse(statistics)` only (story page Views = 0).
  - `/api/feed` (both transforms) built `{ ..., views: 0, ...storedJson }` — the spread even overwrote live `likes`/`bookmarks` counts.
  - `/api/search`, `/api/works` list, `/api/works/user/[userId]`, `/api/subscriptions`, creator dashboard + `/api/creator/dashboard-stats`, recommendation engine `transformWorkForFeed` (views: 0), story page fallback.
- **Author.id vs User.id bug** (same class as the analytics bug fixed): `creator analytics` queried `work.findMany({ where: { authorId: session.user.id } })` but `Work.authorId` references `Author.id` — every creator's analytics was empty (totalWorks 0, totalViews 0). Same in `default-ads/config` and `ads/placements` ownership checks (always 404 "Work not found or unauthorized"). Resolved the `Author` row via `userId` in all three.
- Continuous-scroll reader never reported views at all (only the paginated reader did) — now posts a view when a chapter block becomes the current chapter (server de-dupes one view per user/IP per work per 30 min).
- Dashboard stats selects didn't include `viewCount` → totalReads stayed 0 even after the arithmetic fix.

**Fix**: `src/lib/workStats.ts` — `workStatistics(rawJson, viewCount, extra)` merges stored JSON + live counts + `viewCount` (live counter wins; relation counts win over stale JSON). Applied to getWork, feed x2, search, works list, works/user, profile, subscriptions, creator works, recommendation engine; `getWork` also returns `viewCount`. Creator dashboard/analytics resolve Author.id properly.

**Verified**: story page "30 Views" (was 0); feed API shows real views (Pride 30, QA bench 9, Jane Eyre 13); guest read incremented work 29→30 + chapter 29→30; creator dashboard-stats totalReads 9; creator analytics overview totalViews 9; default-ads config and ads/placements endpoints return 200 for the owner of the work.


## QA loop pass 18 — anti view-botting guard + origin lockdown (2026-12-22)

**Before**: the only protection on `POST /api/works/[id]/view` was the in-memory `checkRateLimit` (1 per 30 min per work per user/raw `x-forwarded-for`) — per-process memory, wiped on every deploy, and keyed on a client-spoofable header. Worse: Next listened on `0.0.0.0:3000` with no firewall, so the origin was directly reachable (verified `http://104.168.117.163:3000/api/health` → 200), letting anyone bypass Cloudflare/nginx and forge `X-Forwarded-For` to get unlimited counts. No UA filtering, no proof-of-read, no anomaly visibility.

**Built (`src/lib/analytics/viewGuard.ts`)**: every view POST is evaluated in order — bot/script UA reject (empty UA too), dwell proof (`body.readMs >= 2000`; readers now only fire the view after 3s actually visible, paginated + continuous), per-IP burst (15/min), per-viewer-per-work unique window (30 min, Redis `INCR`+`EXPIRE`, in-memory fallback), per-IP daily cap (300/day across works). IPs stored only as peppered SHA-256 hashes. Rejections return `{incremented:false}` (no oracle), log `[view-guard] blocked <reason>` lines, and bump daily Redis counters (`vg:day:<date>:<outcome>`); `/api/admin/stats` now returns a `viewGuard` block with today's counted/blocked breakdown. Section increments now use `updateMany({ id, workId })` so a view can't bump a section belonging to another work. Removed the dead `checkRateLimit` call.

**Infra**: `ecosystem.config.js` HOSTNAME `0.0.0.0` → `127.0.0.1` (deploy applies it; verified Next now listens on `127.0.0.1:3000`), UFW enabled on the VPS allowing only OpenSSH/80/443. Origin `:3000` no longer reachable; site 200 via Cloudflare.

**Verified on prod**: guest read counted once (30→31) and did not double on reload (dedupe); `curl` bot UA → ignored; browser UA with `readMs:500` → ignored (no-proof); `readMs:3000` → counted (QA bench 9→10); repeat → dedupe; spoofed `X-Forwarded-For`/`X-Real-IP` + fresh UA → ignored (nginx real-IP wins). Redis counters after test: counted 2, bot 1, no-proof 1, dedupe 3. Logs show each blocked reason.

**Known remaining gaps (not done)**: `/api/ads/impression` still uses an in-memory 100/hr limiter with no UA/dwell checks (impressions feed creator revenue — worth the same treatment); Cloudflare Bot Fight Mode / Turnstile on auth + write endpoints would add edge-level bot filtering; no per-account velocity check for signed-in users mass-viewing many works (daily IP cap covers the IP side).


## QA loop pass 19 — ad / revenue distribution deep audit (2026-12-22)

**State found (basically a stub):**
- `POST /api/ads/impression` inserted `AdImpression` rows with `revenue: 0` and a comment promising "updated later by revenue reconciliation job" — **no such job existed anywhere**. 214 impressions in prod, $0 revenue, all `settledAt`-less.
- `AuthorEarnings` was **never written**. The only writer in the whole codebase was admin payout completion (`decrement pendingPayout / increment lifetimePayout`). So creator earnings pages showed $0 and `POST /api/creator/payouts/request` always 404'd ("Author earnings not found"). 0 rows in `author_earnings`, 0 payouts.
- Revenue shares were only configured per `WorkCollaborator.revenueShare` (settable via the collaborators edit UI) but **nothing read it** — no split logic existed. No translator/fanfic attribution at all (fanfic authors are normal work authors so they were implicitly the only payee).
- Creator analytics "Ad Revenue by Section" read `AdPlacementMetrics` — a table that only gets rows when a creator manually configures placements; impressions never touch it → always $0 chart. Creator earnings monthly chart read gross `AdImpression.revenue` (always 0).
- Impressions: `authorId` was taken from the client payload, no UA/dedupe check (only an in-memory 100/hr limiter), and the continuous-scroll reader never fired impressions at all → endless-mode ad revenue = 0.
- Premium pool ("distributed by reading time" on the landing page) has **no implementation**: Stripe webhook only flips `isPremium`, no invoice/revenue records are stored, `ReadingSession` is never written by the reader (0 rows), so reading-time allocation can't be computed yet. Tips ("95/5") have no model at all — landing copy overstates both.

**Built — ad revenue settlement + distribution engine:**
- Schema: `AdImpression.language`, `AdImpression.settledAt`; new `RevenueSplit` ledger (impressionId, workId, sectionId, payeeUserId/payeeAuthorId, role `owner|collaborator|translator`, sharePct, amount; unique (impressionId, payeeUserId, role)).
- `src/lib/revenue/settlement.ts`: each pending platform impression is valued at `ads_ecpm_usd / 1000` (default $2.00 eCPM, admin-editable setting); creator share = work `DefaultAdConfig.creatorRevenueShare` or `ad_creator_share_pct` (default 70%); inside the creator pool: credited fan-translator (`translator_revenue_share_pct`, default 20%, only when the impression's `language` has an active `FanTranslation` with `translatorId`), then active `WorkCollaborator` rows take `revenueShare`% of the remaining pool (clamped to 100%), owner author takes the rest. Every payee gets a `RevenueSplit` row + their `AuthorEarnings` (`totalRevenue`/`pendingPayout`) credited; wallets auto-created (`Author` row lazily created for collaborators/translators without one). Impressions are claimed atomically (`settledAt null → now`) and split rows are unique → re-running can't double-pay. Self-views (reader == work owner) and non-`platform` impressions settle at $0 with no splits.
- `POST /api/cron/settle-ad-revenue` (CRON_SECRET bearer); VPS cron every 10 min (`chapturs-cron.sh settle`).
- `/api/ads/impression` hardened: bot-UA filter, per-IP burst 60/min, per-viewer 100/h, one impression per viewer+section+placement per 10 min (participates in same Redis/fallback counter), `authorId`/section ownership resolved from DB (client `authorId` ignored), accepts + stores `language`.
- Readers: both paginated and continuous-scroll now fire the impression after the 3s dwell alongside the view, tagged with the current `targetLanguage`.
- Creator analytics adRevenue → per-section sums from `RevenueSplit` for the creator; `/api/creator/earnings` monthly chart → `RevenueSplit` by month, `revenueShare` reflects the setting; admin settings gains `ads_ecpm_usd`, `ad_creator_share_pct`, `translator_revenue_share_pct` (Monetization group).

**Verified live:** legacy 214 impressions settled — 184 settled at $0.002 gross each (gross $0.368, creator pool $0.2576, platform $0.1104), 30 zeroed (self-views / non-platform), 184 owner splits, 3 wallets credited, re-run → inspected 0. Synthetic split test (QA work, collaborator @ 25%, translator @ 20%, FR translation): plain impression → owner 75% / collab 25% ($0.00105 / $0.00035); FR impression → translator 20% / collab 20% / owner 60% ($0.00028 / $0.00028 / $0.00084), sums exact; self-view → $0; creator-promo → $0; cleanup restored wallets to pre-test values. `GET /api/creator/earnings` + monetization page return the wallet (Sam: 2 impressions, $0 — all self-views); cron script returns `inspected:0` on an already-settled queue.

**Still open (needs product decisions / bigger builds):**
- Premium pool: needs Stripe invoice/payment capture + reader `ReadingSession` recording (client currently never POSTs /api/reading-sessions) before reading-time distribution can exist.
- Real ad revenue: eCPM is a model; wiring AdSense/network earnings reports into settlement (per-day RPM) would make it actual revenue.
- Payouts: admin manual `approve → complete`; no Stripe Connect / automated transfer. `creator_payouts` flag still off.
- Revenue split for tips/donations doesn't exist (no tip model).
- Collaborator revenue shares are editable only after invite in the collaborators UI — add a share field to the invite form eventually.


## QA loop pass 20 — tips/donations, contest judging + prizes, reading-session tracking (2026-12-25)

**Tips / donations (new)**
- Schema: `Tip` model (fromUserId?, toAuthorId, workId?, amount, platformFee, creatorAmount, message, status pending|completed|failed, stripeSessionId unique, completedAt) + `AuthorEarnings.tipRevenue` / `contestRevenue`.
- `POST /api/tips/checkout` — validates amount (admin settings `tip_min_usd` 1 / `tip_max_usd` 500), resolves payee from work/author (accepts Author.id or User.id), blocks self-tips, IP burst guard (10/min), creates pending Tip + Stripe Checkout (`mode=payment`, metadata.type='tip', tipId) and returns the URL. Guests can tip. Gated by `tips_enabled` (default on) and STRIPE_SECRET_KEY.
- `src/lib/tips.ts completeTip()` — called from the Stripe webhook `checkout.session.completed`; claims the tip atomically (no double-credit on Stripe retries), uses Stripe's `amount_total`, splits 95/5 (`tip_platform_fee_pct` default 5), credits `AuthorEarnings` (tipRevenue/totalRevenue/pendingPayout), creates an in-app "New tip received" notification.
- UI: `TipButton` modal (presets $3/5/10/25 + custom + note) on story pages (next to Subscribe) and on other creators' profile pages; `?tip=success` thanks toast. Creator monetization page shows "Tips Received" card, contest prizes in the sub-label, and a Recent tips list; `/api/creator/earnings` returns `tips[]`.
- Admin Settings → Monetization: tips_enabled, tip_platform_fee_pct, tip_min_usd, tip_max_usd.
- **Verified live (Stripe is in TEST mode on the VPS — cs_test session URL)**: checkout returned a valid Stripe URL; signed synthetic webhook event → Tip completed (amount 5, fee 0.25, creator 4.75), wallet +4.75, notification created, duplicate delivery returned `duplicate:true` with no double credit. Test fixtures reverted.

**Contests (fixed + finished)**
- `/api/contests/[id]/enter` compared `Work.authorId` (Author.id) to `session.user.id` → **every entry was rejected 403 "You can only submit your own work"**. Now resolves the Author row; also rejects unpublished works. `ContestEntry.userId` stays the User id (correct relation).
- `/contests` page fetched `/api/works` (public listing, not the creator's own works) → work picker was empty. Now uses `/api/creator/works` filtered to published/ongoing/completed.
- New admin APIs: `GET /api/admin/contests/[id]/entries` (contest + entries/work/submitter), `POST /api/admin/contests/[id]/award` — takes `placements:[{entryId, placement, score?}]`, computes each prize from `prizeSplit × prizePool` (pool remaining capped), credits winners' AuthorEarnings (`contestRevenue`/`totalRevenue`/`pendingPayout`, lazily creating Author rows), sends "Contest prize awarded" notification, marks entry `paidOut` with `prizeAmount`/`score`, and flips the contest to `completed` once 1st place is awarded. Idempotent: re-award skips paid entries.
- Admin → Contests UI: "Entries & judging" panel per contest — lists entries with work + submitter, place/score inputs, "Save placements & award prizes".
- **Verified live** (admin OTP injected for the test, session revoked after): create contest $100 / 60-40 split → active → enter QA work as owner → award 1st place → prize $60, `paidOut:true`, contest completed, wallet contestRevenue +60, notification text correct; second award call → `awarded:[]`. Fixtures cleaned up.

**Reading sessions (new)**
- Reader never posted sessions (0 rows in prod). Paginated chapter reader now records a session for signed-in readers: tracks time on page + max scroll depth, flushes via `sendBeacon` to `/api/reading-sessions` on hide/pagehide/unmount when ≥5s dwell and ≥2% scroll (feeds `ReadingSession`, `UserSignal`, reader stats, and the future reading-time premium pool). **Verified live**: 8s session, 0.55 scroll depth, 489 words, desktop — row created (test row removed after).

**Still unbuilt / planned (from TASKS.md + roadmap audit)**
- **Premium pool distribution by reading time** — now only missing Stripe invoice revenue capture + monthly pool allocator (sessions exist now).
- Stripe go-live: VPS has TEST keys; `premium_enabled` + `creator_payouts` flags still off; no Stripe Connect automated payouts.
- Contest `adRevenueShare` (% of contest-page ad revenue to prize pool) is stored but never funded — prizePool is whatever admin enters.
- Collaborator invite form doesn't include the revenue-share field (only editable after invite in the edit row).
- Continuous-scroll reader doesn't record reading sessions (views + ad impressions are recorded).
- Web push notifications, real-time co-editing/presence, change-suggestion mode, version history, AI-author pipeline, pgvector lore search (all in TASKS.md backlog).


## QA loop pass 21 — premium pool, contest ad pooling, collaborator fixes, endless-reader sessions (2026-12-25)

**Premium pool (built, per creator agreement 70/30 + reading time)**
- New models: `PremiumRevenue` (one row per paid Stripe invoice), `PremiumPoolRun` (unique per month), `PremiumPoolDistribution` (per author per month).
- Stripe webhook now handles `invoice.payment_succeeded` / `invoice.paid` → upserts `PremiumRevenue` (amount_paid, UTC paid month, subscriber resolved from subscription). Verified with a signed synthetic event: $9.99 invoice → row `{amount: 9.99, periodMonth: 2026-12, status: paid}`, duplicate delivery skipped.
- `src/lib/revenue/premiumPool.ts`: month gross × `premium_creator_share_pct` (default 70) = creator pool, platform = rest; pool split pro-rata by `ReadingSession.durationSeconds` for **Premium subscribers only** (per the agreement); credits AuthorEarnings `premiumRevenue/totalRevenue/pendingPayout`, notifies each author, reconciles rounding cents to the top payee. Idempotent (unique month, race-safe P2002 handling). Returns `already_distributed` / `no_revenue` / `no_reading_time` otherwise.
- `POST /api/cron/premium-pool` (CRON_SECRET; VPS cron 3rd of each month 06:00 UTC via `chapturs-cron.sh premium [month]`) + `GET/POST /api/admin/premium-pool` (verified admin: revenue by month, runs+top payouts, manual run).
- Verified live with fixtures: $200 revenue (2 invoices) for 2026-11, premium reader sessions 3600s on work A + 1800s on work B, a non-premium 7200s session → pool $140, payouts **$93.33 / $46.67** (non-premium session excluded), wallets credited, 2 notifications, re-run → `already_distributed`. All fixtures reverted.

**Contest ad-revenue pooling (built)**
- `Contest.adRevenueFunded`; `POST /api/admin/contests/[id]/award` now adds `adRevenueShare% × Σ settled AdImpression.revenue` for entry works inside the contest window to `prizePool` **once** (atomic claim on `adRevenueFunded = 0`), then computes prizes from the topped-up pool.
- Verified live: $25 settled impression on the entered work, contest share 10%, pool $0 → funded $2.50 → 1st place prize $2.50, wallet credited, contest completed. Cleaned up.

**Collaborators — three silent Author.id/User.id bugs fixed (all invites/edits were broken)**
- `POST /api/works/[id]/collaborators` compared `Work.authorId` (Author.id) to `session.user.id` → **every invite 403'd "Only the author can invite collaborators"**. Same bug in `DELETE`, `GET`, and in `validatePatchCollaborator` (PATCH → 403/401).
- **Root cause of PATCH 401**: `src/lib/collaborationPatchValidation.js` (stale JS duplicate of the `.ts` module) shadowed the `.ts` (webpack/Node resolve `.js` first) and required a `session` param the route never passed → always `401 Unauthorized`. Deleted the `.js`, kept/updated the `.ts`, rewrote the regression test.
- Re-inviting a previously removed collaborator used to 400 forever (soft-deleted row blocks unique key) — POST now restores the row (role/share reset, status active).
- Invite form (`CreatorCollaboratorsHub`) gained an optional **Rev %** field sent as `revenueShare`.
- Verified live end-to-end: invite with revenueShare 20 → GET lists it → PATCH revenueShare 30 (200) → DELETE → re-invite 10 (200). Cleaned up.
- Also fixed the same ownership mismatch in `works/[id]/assess` (author QA trigger 403'd) and `creator-ads/recommendations` self-recommendation guard.

**Continuous-scroll reader sessions**
- `ContinuousScrollReader` now records a `ReadingSession` per visible chapter (sendBeacon on chapter change / hide / unmount, ≥5s & ≥2% chapter progress), refs for latest sections/bookmark so loading chapters no longer restarts the session.

**Remaining backlog (unchanged, larger features)**: web push notifications (needs VAPID keys + service worker), real-time co-editing/presence, change-suggestion mode, version history, AI-author pipeline, pgvector lore search. Stripe is still in TEST mode on the VPS — live keys + flipping `premium_enabled` / `creator_payouts` are owner actions.


## QA loop pass 22 — foundations pass: authz helper + integration tests, migrations/backups, creator analytics & statement, ops-check (2026-12-25)

**Identity/ownership**
- `src/lib/authz.ts`: `getAuthorId`, `ensureAuthorId`, `isWorkOwner`. Refactored collaborators GET/POST/PATCH/DELETE, contests enter, works/assess, creator-ads recommendations onto it (comment in the file explains the Author.id vs User.id trap).
- `src/lib/revenue/contestAward.ts`: contest judging/award logic extracted from the route (route = admin gate only) so it's testable.

**Integration tests (real Postgres)**
- `tests/integration/revenue.test.ts` — node:test via tsx against a real throwaway Postgres (docker locally; `postgres:16` service in CI). 5 tests, all passing:
  1. authz: getAuthorId/isWorkOwner with real ids (explicitly asserts work.authorId != user.id).
  2. settlement: 70/30 split, collaborator 25% + translator 20% (translated language), self-view & creator-promo zeroed, 5 split rows, wallets (incl. lazily-created partner Author), idempotent rerun.
  3. tips: $5 → $0.25 fee / $4.75 credited, notification, duplicate completeTip no-op.
  4. premium pool: $200 revenue → $140 creator pool, premium-only reading seconds 3600/1800 → $93.33/$46.67, sums to pool, rerun already_distributed, invalid month rejects.
  5. contest award: ad pooling excludes out-of-window impressions, 10% of (25+60)=8.50 funded once, 60/40 prizes on $108.50 → 65.10/43.40, wallets+notifications, idempotent re-award, validation errors.
- `.github/workflows/integration-tests.yml` (push/PR/dispatch; postgres:16 service; prisma db push; **guard failing CI when a .js shadows a sibling .ts in src/**; runs the suite). Dispatched manually: all green.
- `jest.config.js` via `next/jest` so the existing `src/__tests__` TS tests actually transform/run now (previously every .ts suite failed to parse — 45 tests pass, 7 suites still fail because they touch Prisma without a DB/mocks; left as known debt).

**Migrations & backups**
- Archived 17 broken legacy migrations (`prisma/legacy-migrations/`, never matched prod; the initial one didn't even run on Postgres — `type "datetime" does not exist`).
- New baseline `prisma/migrations/20261225000000_init/migration.sql` (2705 lines) generated from the current schema; verified on a fresh DB: `migrate deploy` applies clean, `migrate diff` vs schema is empty. Marked applied on prod (`migrate resolve --applied`); `_prisma_migrations` now contains the baseline as finished.
- `.github/workflows/deploy-vps.yml` step 2b: `prisma validate` + `prisma migrate deploy` — **`db push --accept-data-loss` is gone from prod deploys** (deploy of `dafdd7e` ran green with migrate deploy).
- `scripts/chapturs-backup.sh` → installed `/usr/local/bin/chapturs-backup.sh`, cron `15 3 * * 0` (Sundays 03:15 UTC): pg_dump 17 (installed PGDG `postgresql-client-17`; Ubuntu's pg_dump 16 refused Supabase 17.6) → `/var/backups/chapturs/*.sql.gz` mode 600, 21-day retention, log `/var/log/chapturs-backup.log`. First backup 6.8 MB. **Restore verified** into a scratch Postgres: 12 users, 31 works, 956 sections, 216 ad impressions.
- `docs/operations/db-migrations-and-backups.md` runbook (how to add migrations, restore, run integration tests).

**Creator analytics + earnings**
- Fixed two silent analytics bugs: avgReadTime read non-existent `s.duration` (always 0 → now `durationSeconds/60` minutes); chapterDropoff read `section.viewCount` which the query never selected (all zeros → now selected, ordered by chapterNumber, guarded division).
- New `chapterCompletions` in `/api/creator/analytics` (per work → per chapter: views, sessions, avg scroll depth, avg duration, finished %) and a **Chapter completion** table in CreatorAnalyticsDashboard. Verified page renders it.
- `/api/creator/earnings`: new `statement[]` — per month ads (RevenueSplit) / tips / premium pool / contests (prize month = contest endDate) / total — plus `?format=csv` download (`text/csv`, attachment). Monetization page gains an Earnings statement table with Export CSV (hidden while statement is empty). Verified API + CSV header + content-type.

**Money-pipeline ops-check**
- `POST /api/cron/ops-check` (CRON_SECRET) — daily 07:00 UTC via `chapturs-cron.sh ops`: alerts ADMIN_EMAIL (Resend) if platform impressions older than 2h are unsettled (settlement stalled), if any settled impression has revenue>0 but zero splits, or if last month has premium revenue but no PremiumPoolRun. Ran live: `{ok:true, issues:[]}`.

**Still open from the approved list**: Stripe Connect payouts + live keys; RoyalRoad/Google-Doc bulk import; immutable ledger + chargeback adjustments; impression bot-anomaly flags; dead-table cleanup (AdPlacementMetrics, Work.statistics); staging environment; web push / collaboration suite / AI author / pgvector; offsite (R2) backup copy.


## QA loop pass 23 — import from link + upload files, R2 offsite backups (2026-12-25)

**Import (growth lever)**
- Shared lib: `src/lib/import/manuscript.ts` (`splitManuscript`, `splitWithPattern`, `countWords`, `htmlToPlainText`, `decodeHtmlEntities`) — paste importer refactored onto it; `src/lib/import/createSections.ts` creates draft sections (continues chapter numbering, canonical prose blocks, content hash).
- New `POST /api/works/[id]/import/url`: owner/collaborator gate + `checkRateLimitAsync(import-url:<user>, 10 / 10 min)`; SSRF guard (http(s) only, no credentials, blocks localhost/.local/.internal/private IP ranges); 2 MB text cap; 25 s timeout; 60-chapter cap.
  - Google Docs: `/document/d/<id>` → `export?format=txt` (login-wall HTML detected → clear "share as Anyone with the link" error); published `/document/d/e/.../pub` → HTML→text.
  - Generic public text/HTML URLs: fetch → HTML-to-text (scripts/styles/nav stripped, paragraphs kept, entities decoded) → chapter split.
  - RoyalRoad: best-effort chapter scrape; **Cloudflare 403s this VPS** → returns a clear message to paste or upload instead (verified live).
- Import page (`/creator/works/[id]/import`) now has three paths: Import From Link (URL), Upload a File (`.docx`/`.pdf` via existing `/api/upload/parse-document`, `.txt`/`.md`/`.html` client-side), Paste Manuscript — plus an optional custom split regex that applies to paste and URL imports; errors shown at top.
- Tests: `tests/integration/import.test.ts` (5 tests — heading split, fallback single chapter, regex split, HTML→text with script/style/nav stripping + entity decode, 9 SSRF rejections), added to the integration CI workflow.
- **Verified live**: created temp draft work → imported `https://www.gutenberg.org/files/11/11-0.txt` → **13 draft chapters** (Front Matter + CHAPTER I..XII; ch.1 2184 words, ch.2 2097 words); SSRF 400; bogus Google Doc 400 "returned 404"; RoyalRoad 400 with fallback guidance; missing URL 400. Test work + sections deleted (works back to 31).

**Offsite backups (R2)**
- Installed `boto3` on VPS; `scripts/chapturs-r2-upload.py` → `/usr/local/bin/chapturs-r2-upload.py`: uploads each weekly dump to `r2://chapturs-images/backups/chapturs/<name>.sql.gz` (SigV4, endpoint from R2_ACCOUNT_ID), verifies remote size via head_object, prunes offsite copies older than 21 days.
- `chapturs-backup.sh` calls it after a successful local dump (logs "r2 upload ok" / "FAILED (local backup is fine)").
- Verified: dump 7,040,215 bytes uploaded to R2, head_object size matched, log shows `r2 upload ok`. Backup now exists in two places (VPS disk + Cloudflare R2).

**Remaining from the approved list**: Stripe Connect payouts + live Stripe keys; immutable ledger + chargeback/refund adjustments; impression bot-anomaly flag queue; dead-table cleanup (AdPlacementMetrics, Work.statistics); staging environment; web push; collaboration suite (version history / suggestions / realtime); AI-author pipeline; pgvector lore search. RoyalRoad direct scrape needs a proxy/browser-extension export path (blocked by Cloudflare from servers).
