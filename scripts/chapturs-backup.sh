#!/bin/bash
# Chapturs weekly logical database backup (Supabase → VPS disk) with retention.
# Installed by Hermes 2026-12-25. Cron: 15 3 * * 0  (Sundays 03:15 UTC)
set -o pipefail
umask 077

ENV_FILE=/opt/chapturs/.env.production
BACKUP_DIR=/var/backups/chapturs
LOG=/var/log/chapturs-backup.log
RETENTION_DAYS=21

getenv() { grep -E "^$1=" "$ENV_FILE" | tail -1 | cut -d= -f2- | sed -e "s/^'//" -e "s/'$//"; }

URL=$(getenv DIRECT_URL)
[ -z "$URL" ] && URL=$(getenv DATABASE_URL)
if [ -z "$URL" ]; then
  echo "[$(date -Is)] backup FAILED: no DIRECT_URL/DATABASE_URL in $ENV_FILE" >> "$LOG"
  exit 1
fi

# Supabase runs PostgreSQL 17 — prefer the v17 client if installed (PGDG).
PG_DUMP=pg_dump
for v in 17 16; do
  [ -x "/usr/lib/postgresql/$v/bin/pg_dump" ] && PG_DUMP="/usr/lib/postgresql/$v/bin/pg_dump" && break
done

mkdir -p "$BACKUP_DIR" && chmod 700 "$BACKUP_DIR"
OUT="$BACKUP_DIR/chapturs-$(date -u +%Y%m%d-%H%M).sql.gz"

if "$PG_DUMP" "$URL" --no-owner --no-privileges --schema=public 2>>"$LOG" | gzip -9 > "$OUT"; then
  SIZE=$(du -h "$OUT" | cut -f1)
  echo "[$(date -Is)] backup ok ($SIZE) $OUT" >> "$LOG"
  find "$BACKUP_DIR" -name 'chapturs-*.sql.gz' -mtime +"$RETENTION_DAYS" -delete
  exit 0
else
  echo "[$(date -Is)] backup FAILED — removing partial $OUT" >> "$LOG"
  rm -f "$OUT"
  exit 1
fi
