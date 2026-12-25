# Database migrations & backups

## Migrations (Prisma)

History: prod (Supabase, PostgreSQL 17) was originally created with `prisma db push`.
The old `prisma/migrations/*` folders (2025-09 → 2026-04) never matched the live
schema and fail on a fresh database — they are archived under
`prisma/legacy-migrations/` and must NOT be applied.

On 2026-12-25 the current schema was baselined:

- `prisma/migrations/20261225000000_init/migration.sql` — full schema snapshot
  (`prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script`),
  verified: `prisma migrate deploy` on a fresh DB applies cleanly and
  `migrate diff --from-url <db> --to-schema-datamodel prisma/schema.prisma` is empty.
- The baseline was marked applied on the production DB with
  `prisma migrate resolve --applied 20261225000000_init`.

From now on:

1. Change `prisma/schema.prisma`.
2. Generate a migration:
   `npx prisma migrate dev --create-only --name <short_name>` (needs a shadow DB;
   locally use `DATABASE_URL=postgres://... npx prisma migrate dev --create-only`).
3. Review the SQL — no `DROP COLUMN` surprises.
4. Commit the new `prisma/migrations/<ts>_<name>/migration.sql`.
5. Push to `main`: `.github/workflows/deploy-vps.yml` runs `prisma validate` then
   `prisma migrate deploy` before the build. `db push --accept-data-loss` is gone.

Manual status check (with prod env sourced, e.g. from `/opt/chapturs/.env.production`):
`npx prisma migrate status`.

## Backups

`scripts/chapturs-backup.sh` (installed at `/usr/local/bin/chapturs-backup.sh` on the VPS)
runs weekly via crontab (`15 3 * * 0`, Sundays 03:15 UTC):

- `pg_dump "$DIRECT_URL" --no-owner --no-privileges --schema=public | gzip -9`
  → `/var/backups/chapturs/chapturs-<UTC>-*.sql.gz` (mode 600, umask 077)
- keeps 21 days, logs to `/var/log/chapturs-backup.log`
- uses `/usr/lib/postgresql/17/bin/pg_dump` (PGDG `postgresql-client-17`) because
  Supabase runs PostgreSQL 17 while Ubuntu 24.04 ships pg_dump 16.

Restore (verified 2026-12-25 against a scratch Postgres 16 container):

```bash
createdb chapturs_restore
gunzip -c /var/backups/chapturs/chapturs-YYYYMMDD-HHMM.sql.gz | psql "$RESTORE_URL" -q
```

Verified counts from the 2026-12-25 backup: 12 users, 31 works, 956 sections,
216 ad impressions. Backups are on the same VPS as the app — if the VPS dies the
dumps go with it; copy offsite (R2) before real traffic.

## Integration tests

`tests/integration/revenue.test.ts` (node:test via tsx) runs against a real
throwaway Postgres — locally:

```bash
docker run -d --name chapturs-test-pg -e POSTGRES_PASSWORD=testpass \
  -e POSTGRES_DB=chapturs_test -p 55432:5432 postgres:16-alpine
DATABASE_URL=postgresql://postgres:testpass@localhost:55432/chapturs_test \
DIRECT_URL=postgresql://postgres:testpass@localhost:55432/chapturs_test \
  npx prisma db push --skip-generate --accept-data-loss
DATABASE_URL=postgresql://postgres:testpass@localhost:55432/chapturs_test \
DIRECT_URL=postgresql://postgres:testpass@localhost:55432/chapturs_test \
  npx tsx --test tests/integration/revenue.test.ts
```

CI: `.github/workflows/integration-tests.yml` (postgres:16 service, schema push,
.js-shadows-.ts guard, runs the suite).
