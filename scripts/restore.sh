#!/usr/bin/env bash
# Restore a backup made by backup.sh into an EMPTY database.
#   TARGET_URL=postgresql://.../armerd_restore ./scripts/restore.sh backups/armerd-20261121-020000.dump
# It refuses to restore into a database that already has tables, so it can't overwrite live data by accident.
# Practise this on a scratch database now and then. A backup you've never restored is a hope, not a backup.
set -euo pipefail
FILE="${1:?usage: restore.sh <backup file>}"
: "${TARGET_URL:?set TARGET_URL to the empty database to restore into}"
DB_NAME="${TARGET_URL##*/}"; DB_NAME="${DB_NAME%%\?*}"

run_psql() { if command -v psql >/dev/null 2>&1; then psql "$TARGET_URL" -tAc "$1"; else docker exec "${DOCKER_DB:-armerd-db-1}" psql -U "${PGUSER:-armerd}" -d "$DB_NAME" -tAc "$1"; fi; }
TABLES=$(run_psql "select count(*) from information_schema.tables where table_schema='public'")
[ "$TABLES" = "0" ] || { echo "refusing: $DB_NAME already has $TABLES tables. Restore into an empty database." >&2; exit 1; }

if command -v pg_restore >/dev/null 2>&1; then
  pg_restore --no-owner --no-privileges --dbname "$TARGET_URL" "$FILE"
else
  docker exec -i "${DOCKER_DB:-armerd-db-1}" pg_restore --no-owner --no-privileges -U "${PGUSER:-armerd}" -d "$DB_NAME" < "$FILE"
fi
echo "restored into $DB_NAME: $(run_psql "select count(*) from information_schema.tables where table_schema='public'") tables"
