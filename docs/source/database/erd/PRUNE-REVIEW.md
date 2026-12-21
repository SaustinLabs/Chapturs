# Table consolidation / prune review — 2026-12-21

> **STATUS UPDATE (pass 4, commit 1a32440 — APPLIED + deployed):** dropped 8 dead zero-row tables:
> `recommendation_cache`, `recommendation_feedback`, `search_analytics`, `ab_test_groups`,
> `assessment_feedback`, `assessment_prompt_templates`, `quality_assessment_history`,
> `premium_revenue_pools`. Kept `trending_metrics` (used by similarity lib), `series_volumes`/`series_works`
> (used by series pages via `volumes` include), `default_ad_configs` (UI+route), `section_presence` (route),
> `work_semantic_profiles` (quality libs). Still deferred: translations tier stack, living-worlds stack.
>
> **STATUS UPDATE (pass 3, commit db88410 — APPLIED + deployed):**
> `SectionEditSuggestion` merged into `edit_suggestions`; `creator_profiles` merged into `authors`;
> `contributor_profiles` merged into `users`; `ad_campaigns` + `_AdCampaignToAdPlacement` dropped.
> Still open / product call: translations tier stack, `series_volumes`(+`series_works`), living-worlds stack,
> `default_ad_configs` / `ad_placement_metrics`, `section_presence`.

Answer to the review question "give us a prune/merge list for the overlapping translation /
suggestion / gamification / ad tables". Evidence = live row counts (prod `count(*)` on
2026-12-21) + static usage count in `src/` + `src/app/api/` (grep for the Prisma model /
table name; `node_modules` and generated client excluded).

No table was dropped by this review. Everything below is a **recommendation for a product call**.

## A. Consolidate (overlapping pairs/groups)

| group | table | rows | files | API routes | verdict |
|---|---|---:|---:|---:|---|
| suggestions | `edit_suggestions` | 0 | 9 | 4 | **keep this one** — snake_case, newer fields (`type`, `originalText`, `suggestedText`, `reviewedBy`), used by reader UI + creator queue + moderation |
| suggestions | `SectionEditSuggestion` | 0 | 6 | 2 | **merge then drop** — parallel older flow, has its own `/api/.../suggestions` + `/api/.../suggestions/[suggestionId]` routes. Both tables are empty, so merging = repoint the 2 routes at `edit_suggestions` and drop it. Bonus: kills the last PascalCase table name and `section_versions.suggestionId` then points at `edit_suggestions` (or drop that column if the version flow only uses the new table). |
| translation | `fan_translations` | 4 | 13 | 10 | **keep** — the live community-translation path |
| translation | `fan_content_votes` | 2 | 3 | 3 | **keep** — votes for fan content (translations + audiobooks) |
| translation | `translations` | 0 | 6 | 2 | **defer/drop candidate** — the "tiered official translation" subsystem; no rows, no ship |
| translation | `translation_votes` | 0 | 3 | 3 | follows `translations` — drop with it |
| translation | `translator_profiles` | 0 | 2 | 1 | follows `translations` — drop with it (the original `translator_profiles.userId` missing-FK finding becomes moot) |
| translation | `translation_suggestions` | 2 | 4 | 4 | **split-dependent** — currently has both `translationId` (→ `translations`) and `fanTranslationId` (→ `fan_translations`); the 2 real rows are on the fan side. If the tiered subsystem is dropped, collapse to one `fanTranslationId` NOT NULL and drop `translationId`. |
| profiles | `authors` | 9 | 28 | 24 | **keep — the real author identity** (FK target of 10 tables) |
| profiles | `user_profiles` | 4 | 4 | 2 | **keep** — generic end-user profile (4 rows); distinct from `authors` |
| profiles | `creator_profiles` | 0 | 3 | 2 | **merge then drop** — empty 1:1 profile extension of `authors`; 0 rows, page-builder blocks (`profile_blocks`) if unshipped can fold or go with it |
| profiles | `contributor_profiles` | 0 | 4 | 2 | **merge then drop** — same story: empty 1:1 on `users`, QA/contributor settings only |

Net if product agrees: −6 tables (`SectionEditSuggestion`, `translations`, `translation_votes`,
`translator_profiles`, `creator_profiles`, `contributor_profiles`) and a strict
reduction of the translation FK surface from 11 constraints to ~4.

## B. Drop / defer candidates

| group | table | rows | files | routes | verdict |
|---|---|---:|---:|---:|---|
| gamification | `achievements` | 11 | 25 | 12 | **live enough — keep** (achievement definitions + profile UI) |
| gamification | `user_achievements` | 0 | 9 | 3 | keep until the unlock path ships; it is wired in code, just no unlocks yet |
| gamification | `points_ledger` | 12 | 3 | 1 | **keep** — actual ledger rows exist |
| gamification | `level_tiers` | 5 | 3 | 0 | **keep** — 5 config rows, read via lib (no route needed) |
| ads | `ad_campaigns` | 0 | 0 | 0 | **drop candidate** — self-serve campaign UI was never built; zero code refs |
| ads | `_AdCampaignToAdPlacement` | 0 | 0 | 0 | implicit M2M join for the above; goes with `ad_campaigns` |
| ads | `default_ad_configs` | 0 | 1 | 1 | keep only if per-work defaults are planned; currently empty + one route |
| ads | `ad_placement_metrics` | 0 | 2 | 2 | **defer** — rollup table, empty; drop if OLTP rollups stay unbuilt |
| ads | `ad_placements` | 0 | 5 | 4 | **keep** — placement UI/route exists (renders house ads); only its metric rollups are speculative |
| ads | `ad_impressions` | 119 | — | — | **keep** — the only ad table with real data (119 rows, all section-scoped → hence NOT NULL `sectionId`) |
| living world | `living_worlds` + `world_council_*` + `lore_contradiction_flags` + `canon_entries` + `canon_characters` | 0 | 9+3+2+5+2 | 1–3 | **unshipped feature, defer** — schema + repo + 3 routes exist, no data. Keep if Living Worlds is on the roadmap; drop as a unit otherwise (5 tables + council members/votes = 7). |
| series | `series_volumes` | 0 | 0 | 0 | **drop candidate** — zero code refs, zero rows |
| series | `series_works` | 0 | 2 | 0 | check the 2 refs (likely schema relation only) — drop with `series_volumes` if the volume feature is dead |
| presence | `section_presence` | 0 | 1 | 1 | **good Redis/SSE candidate** — DB table for live "who's reading this section" is the wrong store; empty today |
| locks | `section_locks` | 6 | 1 | 0 | keep for now (real rows, used by a lib not a route) — revisit if you move editing locks to Redis |
| metrics | `trending_metrics` | 0 | 1 | 0 | **defer** — 1:1 with `works`; compute on the fly or materialize only once it's used |

## C. Immediate safe wins (no product call needed)

1. Consolidate `SectionEditSuggestion` → `edit_suggestions` (both empty; repoint 2 routes).
2. Drop `series_volumes` (+ `series_works` after the 2 refs are checked) — nothing reads them.
3. If the tiered-translation subsystem is not on the roadmap: drop `translations`,
   `translation_votes`, `translator_profiles`, collapse `translation_suggestions` to
   `fanTranslationId`.
4. `_AdCampaignToAdPlacement` + `ad_campaigns` if self-serve ads aren't planned.
5. `creator_profiles` + `contributor_profiles` → fold needed fields into `authors` / `users`.

Everything else in the list has either real rows (`achievements`, `points_ledger`, `level_tiers`,
`ad_impressions`, `section_locks`, `user_profiles`, `authors`, `fan_translations`,
`fan_content_votes`) or a purpose-built feature behind it (`living_worlds` stack, `ad_placements`)
and should not be dropped just because it's empty.
