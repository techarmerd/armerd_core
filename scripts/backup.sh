#!/usr/bin/env bash
# Back up the database to a compressed file, keep the last N days, and optionally copy it to S3.
#   DATABASE_URL=postgresql://... ./scripts/backup.sh
# Settings (environment): BACKUP_DIR (default ./backups), KEEP_DAYS (default 14), BACKUP_S3_URI (e.g. s3://bucket/armerd).
# Uses pg_dump if installed; otherwise the local docker-compose database container (set DOCKER_DB to its name).
# On a managed database (RDS, Neon, Supabase) also turn on the provider's automated backups and point-in-time
# recovery. This script is the extra copy you control, and what you use for restore drills.
set -euo pipefail
: "${DATABASE_URL:?set DATABASE_URL}"
DIR="${BACKUP_DIR:-./backups}"; KEEP="${KEEP_DAYS:-14}"
mkdir -p "$DIR"
FILE="$DIR/armerd-$(date +%Y%m%d-%H%M%S).dump"

if command -v pg_dump >/dev/null 2>&1; then
  pg_dump --format=custom --no-owner --no-privileges "$DATABASE_URL" > "$FILE"
else
  DB_NAME="${DATABASE_URL##*/}"; DB_NAME="${DB_NAME%%\?*}"
  docker exec "${DOCKER_DB:-armerd-db-1}" pg_dump --format=custom --no-owner --no-privileges -U "${PGUSER:-armerd}" "$DB_NAME" > "$FILE"
fi
[ -s "$FILE" ] || { echo "backup is empty, something went wrong" >&2; rm -f "$FILE"; exit 1; }
echo "backup written: $FILE ($(du -h "$FILE" | cut -f1))"

if [ -n "${BACKUP_S3_URI:-}" ]; then aws s3 cp "$FILE" "$BACKUP_S3_URI/$(basename "$FILE")" && echo "copied to $BACKUP_S3_URI"; fi
find "$DIR" -name 'armerd-*.dump' -mtime +"$KEEP" -delete
