#!/bin/sh
set -eu
umask 077
base=/opt/math-growth/current
backup=/var/backups/math-growth
install -d -m 700 "$backup"
stamp=$(date -u +%Y%m%dT%H%M%SZ)

cleanup() {
  rm -f "$backup/$stamp.database.dump.tmp" "$backup/$stamp.private.tar.gz.tmp"
}
trap cleanup EXIT INT TERM

echo "math-growth unified backup started: $stamp"
docker compose -f "$base/compose.safe.yml" exec -T postgres pg_dump -U math -Fc math_growth > "$backup/$stamp.database.dump.tmp"
test -s "$backup/$stamp.database.dump.tmp"
mv "$backup/$stamp.database.dump.tmp" "$backup/$stamp.database.dump"
echo "database dump ready: $backup/$stamp.database.dump"

docker compose -f "$base/compose.safe.yml" exec -T api tar -czf - -C /app/data/private . > "$backup/$stamp.private.tar.gz.tmp"
test -s "$backup/$stamp.private.tar.gz.tmp"
mv "$backup/$stamp.private.tar.gz.tmp" "$backup/$stamp.private.tar.gz"
echo "private archive ready: $backup/$stamp.private.tar.gz"

echo "math-growth backup completed: $stamp"
