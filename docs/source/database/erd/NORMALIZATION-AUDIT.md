# Chapturs — normalization audit (workId/sectionId pairs, denormalization, 1NF)

> **STATUS (2026-12-21): APPLIED to production — pass 1 (89c885c) + pass 2 (c89629f)** via commit 89c885c (Prisma schema + `prisma db push`
> through the deploy pipeline) plus one raw-SQL step for the two CHECK constraints.
> What actually landed, vs the draft below:
> - composite FKs added for `section_versions`, `quality_assessments`, `quality_assessment_queue`,
>   `quality_assessment_history`, `translations`, `translation_suggestions`, `edit_suggestions`,
>   `fan_translations`, `fan_audiobooks` (all `(workId, sectionId|chapterId) → sections(workId,id)`)
>   and `payouts (authorId, earningsId) → author_earnings(authorId, id)`; new unique indexes
>   `sections_workId_id_key` and `author_earnings_authorId_id_key`; the superseded plain FKs dropped.
> - `SectionEditSuggestion.workId` and `chapter_reactions.workId` dropped (code + schema updated).
> - `translation_suggestions.fanTranslationId` added (backfilled from the 2 live rows);
>   `translationId` now only → `translations.id`; `/api/translations/suggestions` POST repaired
>   (loads parent translation, fills all NOT NULL columns); fan-translations suggest route writes
>   `fanTranslationId`.
> - 16 new plain FKs (translator_profiles.userId, translation_suggestions userId/reviewedBy,
>   edit_suggestions userId/reviewedBy, translations.translatorId, quality_assessments.reviewedBy,
>   quality_assessment_history assessmentId/changedBy, content_validations.reviewedBy,
>   ad_impressions.sectionId, ad_placements.sectionId).
> - XOR CHECKs (content_validations, content_moderation_queue) applied as raw SQL (Prisma ignores
>   CHECKs; `migrate diff` stays empty). Orphan queue row deleted.
> - DIVERGENCE from §2/§5: the nullable-sectionId composite FKs (`ad_impressions`, `ad_placements`,
>   `reading_history`, `reading_sessions`) were **not** added as raw SQL, because the deploy pipeline
>   runs `prisma db push` and Prisma cannot model mixed-arity composites (they would be dropped as
>   drift on the next deploy). Plain sectionId FKs were added for ad_impressions/ad_placements and
>   app-level guards now reject mismatched pairs in `/api/reading-progress` and `/api/ads/impression`.
> - Verification: prisma validate/generate OK, `tsc --noEmit` clean, deploy db push applied,
>   post-deploy `prisma migrate diff` empty, pm2 reloaded, `/` + API 200.

Generated 2026-12-21, same pass as `SCHEMA-AUDIT.md`. Live production DB, read-only.
Data probes + code reading (Next.js app routes). Companion DDL: `NORMALIZATION-MIGRATION.sql`
(dry-run verified inside BEGIN … ROLLBACK; nothing applied).

## 0. Verdict on SectionEditSuggestion (the question)

Yes — in the strict textbook sense it is a 3NF violation: `sectionId → sections.workId` makes
`workId` a non-key attribute determined by another non-key attribute (`sectionId`), i.e. a
transitive dependency. And the door is open: `workId` has **no FK at all**, `sectionId` has a
CASCADE FK, and nothing forces the two to agree. One bad write = a suggestion attached to a
section in a different work.

But the app never reads `workId` on this table:
- GET `/api/works/[id]/sections/[sectionId]/suggestions` filters `where: { sectionId, status }`
  (workId only comes from the path for the auth check).
- POST writes both `workId` and `sectionId` straight from the path params.
- 0 rows in the table. No query anywhere filters or sorts by `workId`.

So: **drop `workId` and its index.** That is the 3NF fix with zero query cost, zero backfill
(0 rows), and one line of code change (remove `workId` from the `sectionEditSuggestion.create`
data). The composite-FK alternative is real but unnecessary here — no performance or natural-key
argument for keeping it (unlike `quality_assessments`, see below).

`section_versions` is NOT in the same boat: `workId` is genuinely used — the versions API
filters `where: { id, workId, sectionId }` and there is an index `(workId, sectionId, createdAt)`.
Keep `workId`, but it currently has two independent FKs (`workId→works`, `sectionId→sections`)
and nothing tying them together → same mismatch door. Lock it with the composite FK.

## 1. Evidence (live data, probes run 2026-12-21)

| table | rows | workId | sectionId/chapterId | pair mismatches | section missing | code filters by workId? |
|---|---|---|---|---|---|---|
| SectionEditSuggestion | 0 | NN, **no FK** | NN, FK | 0 | 0 | no |
| section_versions | 2 | NN, FK | NN, FK | 0 | 0 | **yes** (versions route + index) |
| edit_suggestions | 0 | NN, **no FK** | NN, **no FK** | 0 | 0 | **yes** (`where {workId}` ×2 routes) |
| block_comments (DEPRECATED) | 0 | NN, no FK | NN, no FK | 0 | 0 | no |
| chapter_reactions | 2 | NN, FK (`"denormalized for fast author analytics"`) | NN, FK | 0 | 0 | no (queries are by sectionId/userId) |
| reading_history | 7 | NN, FK | **nullable**, FK (7/7 set) | 0 | 0 | identity key `@@unique([userId,workId])` |
| reading_sessions | 0 | NN, FK | **nullable**, FK | 0 | 0 | no (work-level rows possible) |
| ad_placements | 0 | NN, FK | **nullable**, **no FK** | 0 | 0 | work-wide placement, optional section narrowing |
| ad_impressions | 119 | NN, FK | **nullable**, **no FK** (119/119 set) | 0 | 0 | yes (ad reporting by work) |
| content_validations | 14 | **nullable, always NULL** | nullable, FK (14/14 set) | 0 | 0 | work OR section (see §4) |
| content_moderation_queue | 7 | **nullable, always NULL** | nullable, FK (7/7 set) | 0 | 0 | work OR section (see §4) |
| quality_assessments | 0 | NN, **no FK** | NN, **no FK** | 0 | 0 | natural key `@@unique([workId,sectionId])`, upsert by it |
| quality_assessment_history | 0 | NN, no FK | NN, no FK (+ assessmentId) | 0 | 0 | no |
| quality_assessment_queue | 18 | NN, no FK | NN, no FK | 0 | **1 orphan** | queue keyed on the pair |
| translations | 0 | NN, no FK | NN, **no FK** | 0 | 0 | index on workId |
| translation_suggestions | 2 | NN, no FK | NN, no FK | 0 | 0 | writes copy from fan_translation |
| fan_translations | 4 | NN, FK | NN (`chapterId`), FK | 0 | 0 | index `(workId, languageCode, tier)` |
| fan_audiobooks | 0 | NN, FK | NN (`chapterId`), FK | 0 | 0 | index `(workId, tier)` |
| payouts | 0 | NN (`authorId`), FK | NN (`earningsId`), FK | 0 mismatch author vs earnings | — | **yes** (admin routes filter `authorId in (...)`) |

Mismatch probe: `x."workId" IS DISTINCT FROM (SELECT 1 FROM sections s WHERE s.id = x.section)`.
Zero mismatches today in every populated table — the app has been consistent so far, but only by
convention. Nothing structural stops the next writer.

## 2. (a) True 3NF / transitive redundancy — what to do

**Drop the redundant column** (no read path depends on it):
- `SectionEditSuggestion.workId` — see §0. Drop column + `@@index([workId])` + the scalar from
  `sectionEditSuggestion.create` data in `src/app/api/works/[id]/sections/[sectionId]/suggestions/route.ts`.
- `chapter_reactions.workId` — comment claims "fast author analytics" but nothing in `src`
  queries reactions by work; groupBy/findMany are all sectionId/userId. 2 rows, 0 mismatch.
  Drop column + FK + `@@index([workId])` + the `work` relation in Prisma + `workId` in the
  `chapterReaction.create` data in `src/app/api/works/[id]/sections/[sectionId]/react/route.ts`.
  (If you really want per-work reaction analytics later, composite FK is there: the index on
  `(workId, sectionId)` gives you the scan anyway.)

**Lock the pair with a composite FK** (keep the column because something legitimately needs it):
`ALTER TABLE t ADD FOREIGN KEY ("workId","sectionId") REFERENCES "sections"("workId","id") ON DELETE CASCADE;`
Requires `UNIQUE (workId, id)` on `sections` first (trivial: id is PK; the index is ~951 rows).

| table | why workId stays | composite FK |
|---|---|---|
| section_versions | versions route queries `{id, workId, sectionId}`; index `(workId, sectionId, createdAt)` | (workId, sectionId) → sections(workId,id) CASCADE — replaces its two plain FKs |
| quality_assessments | `@@unique([workId, sectionId])` is the natural key and the upsert key (`workId_sectionId`) — you need the pair to scope the uniqueness | (workId, sectionId) CASCADE; keeps the pair unique |
| quality_assessment_queue | queue item is keyed on the pair; upsert-worker looks it up by (workId, sectionId) | (workId, sectionId) CASCADE (leave NOT VALID until the 1 orphan row is cleaned) |
| quality_assessment_history | audit-of-assessment snapshot; derivable from `assessmentId`/`sectionId` — **alternative: drop both and join via `assessmentId`** (empty table, free to do) | (workId, sectionId) CASCADE + `assessmentId→quality_assessments(id)` |
| translations | app indexes workId; content keyed by work | (workId, sectionId) CASCADE |
| translation_suggestions | same; copies the pair from the fan translation | (workId, sectionId) CASCADE |
| fan_translations | index `(workId, languageCode, tier)`; work-level listing | (workId, chapterId) → sections(workId,id) CASCADE (also consider renaming chapterId→sectionId later) |
| fan_audiobooks | index `(workId, tier)` | (workId, chapterId) CASCADE |
| edit_suggestions | **queried by `workId` in two routes** (`/api/edit-suggestions`, `/api/creator/suggestions/queue`) → workId is the query key; also add the 4 missing FKs (§4) | (workId, sectionId) CASCADE |
| payouts | admin routes filter/update `where authorId in (...)`; `author_earnings.authorId` is UNIQUE so `earningsId → authorId` is functionally determined (1:1) | (authorId, earningsId) → author_earnings(authorId, id) CASCADE — needs `UNIQUE (authorId, id)` on author_earnings (also trivial) |

**Composite FK, nullable sectionId (MATCH SIMPLE)** — sectionId NULL = work-level row (constraint
skipped), sectionId set = must belong to workId. `ON DELETE SET NULL ("sectionId")` (PG 15+
column list; we're on PG 17.6) keeps today's "section deleted → row falls back to work-level"
behaviour:

| table | note |
|---|---|
| reading_history | pair isn't redundant (unique `(userId, workId)` is the identity; sectionId = current position pointer). Lock it |
| reading_sessions | work-level session allowed → nullable stays |
| ad_placements | work-wide placement, optional section narrowing. Also **missing the sectionId FK entirely** today |
| ad_impressions | same; 119 rows all resolve today, 0 mismatches. **Missing sectionId FK** |

## 3. (b) Intentional read / snapshot denormalization — keep, but document or lock

- **`payouts.authorId`** next to `payouts.earningsId` — derived (1:1 via `author_earnings.authorId`
  UNIQUE) but actively filtered by admin queries → keep + composite FK (above), don't drop.
- **`username` copies**: `edit_suggestions.username` (`// Denormalized for performance` in
  Prisma) and `block_comments.username`. Written as `session.user.name` at create time, rendered
  directly in `CreatorSuggestionsHub` / `CreatorSuggestionQueue`. `users.username` is **mutable**
  (`/api/auth/set-username`, `/api/onboarding/complete`) → after a rename, old suggestions show
  the old name. That's a deliberate snapshot if you *want* historic attribution; it's stale data
  if you expect current names. Pick one: keep (add a comment; optionally refresh on rename) or
  drop and join `users`. `block_comments` is marked DEPRECATED in `schema.prisma` → drop the whole
  table instead of fixing its columns.
- **`workId` on quality_assessments / section_versions / translations / fan_* / edit_suggestions`**
  — kept for query keys, natural uniqueness, or indexes. Not accidental; lock with composite FKs.
- **`quality_assessment_history`'s copied pair** — a point-in-time snapshot of the assessment row
  (reasonable for audit), but nothing prevents it disagreeing with `assessmentId`. Either drop it
  and join, or enforce both (FK on assessmentId + composite pair).
- **`content_validations` / `content_moderation_queue`** — NOT a transitive pair. Real model is
  "work-level OR section-level row"; `ContentValidationService.ts` deliberately writes
  `workId: sectionId ? undefined : workId`. The bug is that nothing enforces the XOR, so both or
  neither can be set. Add `CHECK (num_nonnulls("workId","sectionId") = 1)` (data satisfies it:
  14/14 and 7/7 rows are section-level, workId NULL). Plain FKs already exist on both columns.

## 4. (c) 1NF / missing-FK cleanup (this pass surfaced more than the pairs)

- **Missing FKs on the tables in scope** (details + SQL in `proposed-fk-constraints.sql`):
  `edit_suggestions` has *none* (workId, sectionId, userId, reviewedBy); `translations` none
  (workId, sectionId, translatorId); `translation_suggestions` none (workId, sectionId, userId,
  reviewedBy); `quality_assessments` / `_history` / `_queue` none; `ad_impressions.sectionId`,
  `ad_placements.sectionId` none; `block_comments` none (deprecated → drop table).
  `chapter_reactions`, `reading_history`, `reading_sessions`, `fan_translations`, `fan_audiobooks`,
  `section_versions`, `payouts`, `content_validations`, `content_moderation_queue` already FK'd.
- **`translation_suggestions.translationId` is a polymorphic FK with no discriminator — and my
  earlier audit got this wrong, corrected here.** The 2 live rows point at `fan_translations.id`
  (created by `/api/fan-translations/[id]/suggest` with `translationId: id` = the fan translation
  id), but `/api/translations/suggestions` treats the same column as `translations.id`. Do **not**
  apply the `→ translations` FK I proposed earlier; split the column
  (`translationId → translations.id`, `fanTranslationId → fan_translations.id`) or add
  `translationTargetType`. I removed that line from the proposed-FK SQL.
- **`/api/translations/suggestions` POST is broken against the live table**: it creates with
  only `translationId, suggestedText, reason, userId, status`, but `workId`, `sectionId`,
  `blockId`, `sentenceId`, `language`, `originalText` are all `NOT NULL` with no default → every
  POST fails at the DB. Either fix the route to send the required columns (plus the split
  translation target) or delete the endpoint.
- **`blockId` / `sentenceId` are content anchors**, not rows (block/sentence ids inside
  `sections.content`) — stringified indexes (`blockId: String(blockIndex)`, `sentenceId: '0'`).
  Can't be FKs; they belong to the `.chapt` document model. Document that, or give them a real
  table if you ever need referential integrity at that granularity.
- **`translations.translatorId`** — intent unclear (users vs translator_profiles); earlier audit
  flagged it as an assumed target. With `translator_profiles.userId` becoming a real FK, either
  target works; pick one.
- **`block_comments`** — DEPRECATED model, 0 rows, no FKs, duplicate of `comments` with a blockId.
  Drop the table rather than normalizing it.

## 5. ORM / Prisma impact — read before touching schema.prisma

1. **Composite FKs are supported by Prisma** via one composite relation. For a NOT NULL pair:
   ```prisma
   model Section { ... @@unique([workId, id]) }            // required FK target
   model SectionVersion {
     workId String
     sectionId String
     section Section @relation(fields: [workId, sectionId], references: [workId, id], onDelete: Cascade)
     // remove the separate `work` and `section` relations — workId/sectionId are now one FK pair
   }
   ```
   Scalars stay in the model (selects/filters by `workId` keep working). `prisma migrate dev`
   generates `FOREIGN KEY (workId, sectionId) REFERENCES sections(workId, id)`.
   Do NOT keep Prisma's `sectionId → sections(id)` relation *and* the composite one: Prisma rejects
   two relations over the same scalar field without explicit naming, and the DB would have both FKs.
   Migration SQL must therefore drop the two plain constraints (the provided file does).
2. **Mixed nullability composite relations are NOT supported by Prisma** (it requires all relation
   scalars to have the same optionality — prisma#20406 / #6042). `ad_impressions`, `ad_placements`,
   `reading_history`, `reading_sessions` have `workId NOT NULL` + `sectionId NULL` → their composite
   FKs must live in hand-written SQL (the migration file), and Prisma will not know about them.
   Consequences: `prisma migrate diff` will report them as drift and may propose dropping them —
   keep those migrations hand-written (`prisma migrate deploy`, and re-check `migrate diff` after
   deploy). If you'd rather have them Prisma-managed: `ad_impressions` (119/119) and
   `reading_history` (7/7) are always section-scoped today — making `sectionId NOT NULL` there
   would let Prisma model them. `ad_placements` / `reading_sessions` must stay nullable (work-level
   rows are a legitimate state).
3. **CHECK constraints (XOR) are not representable in Prisma schema** — raw SQL only, same drift
   caveat as above. They are one-liners; worth it (or move the XOR into app validation and skip).
4. **Column drops need a code change in the same deploy**: remove `workId` from
   `sectionEditSuggestion.create` (suggestions route) and `chapterReaction.create` (react route),
   delete the Prisma scalar fields, their `@@index([workId])`, and `ChapterReaction.work` relation.
   No read code touches them (verified by grep), so nothing else breaks; `next build` / typecheck
   catches any leftover.
5. **Constraint additions are safe with the current app**: every populated table has 0 mismatches
   today, so adding the composite FKs NOT VALID then validating works without data fixes. Only
   `quality_assessment_queue` needs its 1 orphan row cleaned first (strip: the single queue row
   `cmrchwiha00fvxsflzg13vmsp` references deleted work `cmrchvjv300fcxsflycmfrgei` / section
   `cmrchvjxn00fexsflvopu2prc`).
6. **Deploy order I'd use**: add unique indexes (CONCURRENTLY on prod, trivial here) → add
   composite FKs NOT VALID → deploy code without the dropped `workId` writes → clean orphan →
   validate → drop `workId` columns in a later migration (or same, if deploy is atomic).
   The provided file does the DDL in one transaction (fine for this DB's size); split the column
   drops out if code and DB deploys are not simultaneous.

## 6. Dry run

Both SQL files were executed against prod inside `BEGIN … ROLLBACK`, first separately and then
**combined in deploy order** (`proposed-fk-constraints.sql` → `NORMALIZATION-MIGRATION.sql`):
- normalization alone: 137 → 142 FKs in-transaction (14 composite/derived FKs added, 8 superseded
  plain FKs + 1 column-bound FK dropped, 2 columns dropped), 2 CHECK constraints added, all 15
  clean validations passed — zero errors.
- combined: **178 FKs, 2 CHECKs, 991 → 989 columns** in-transaction; after ROLLBACK the DB is
  byte-for-byte back at 137 FKs / 0 CHECKs / 991 columns.
Nothing persisted; `SectionEditSuggestion.workId` is still present.

## 7. What I did not decide (needs a human)

- `quality_assessment_history`: keep pair as snapshot or drop both columns (both in the doc).
- `translations.translatorId` target (users vs translator_profiles).
- `translation_suggestions.translationId` split scheme (new column vs targetType) and whether
  `/api/translations/suggestions` should be fixed or removed.
- `edit_suggestions.username` snapshot vs join (and whether `block_comments` is truly droppable).
- Whether to rename `fan_translations.chapterId` / `fan_audiobooks.chapterId` → `sectionId`
  (pure churn, breaks Prisma schema + queries referencing `chapterId`; cosmetic consistency win).
