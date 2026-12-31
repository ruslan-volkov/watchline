#!/usr/bin/env bash
set -euo pipefail

dir="$1"
read -ra psql <<<"${PSQL:-psql $DATABASE_URL}"
psql+=(-X -q -v ON_ERROR_STOP=1)

if [ "$("${psql[@]}" -At -c 'select count(*) from auth.users')" != 0 ]; then
  echo "This database already has accounts: restore into an empty one." >&2
  exit 1
fi

if ! diff <("${psql[@]}" -At -c 'select version from supabase_migrations.schema_migrations' | sort) \
  <(sort "$dir/migrations.txt"); then
  echo "The migrations differ (< this database, > the backup): apply exactly the backup's." >&2
  exit 1
fi

replaced=$(cut -f1 "$dir/counts.tsv" | grep -v '^auth\.' | paste -sd, -)
log="$(mktemp)"
trap 'rm -f "$log"' EXIT
if ! { echo "truncate $replaced;" && cat "$dir/data.sql"; } |
  "${psql[@]}" --single-transaction >"$log" 2>&1; then
  if [ "${SHOW_ERRORS:-}" = true ]; then
    cat "$log" >&2
  else
    echo "The restore failed and changed nothing. SHOW_ERRORS=true prints why, with personal data." >&2
  fi
  exit 1
fi

wrong=0
while IFS=$'\t' read -r table expected; do
  actual=$("${psql[@]}" -At -c "select count(*) from $table" </dev/null)
  if [ "$actual" != "$expected" ]; then
    echo "$table: $actual rows, the backup has $expected." >&2
    wrong=1
  fi
done <"$dir/counts.tsv"
[ "$wrong" = 0 ] && echo "Restored: every table has the backup's row count."
exit "$wrong"
