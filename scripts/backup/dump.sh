#!/usr/bin/env bash
set -euo pipefail

out="$1"
shift
[ $# -gt 0 ] || set -- --linked
mkdir -p "$out"
umask 077

supabase migration list "$@" --output-format json |
  jq -er '.migrations[] | select((.remote // "") != "") | .remote' >"$out/migrations.txt"

supabase db dump "$@" --data-only --use-copy --schema public,private,auth --file "$out/all.sql"

awk -v counts="$out/counts.tsv" '
  /^COPY / && !copying {
    split($2, name, "\"")
    table = name[2] "." name[4]
    copying = 1
    keep = name[2] == "public" ||
      (name[2] == "private" && name[4] != "catalogue_requests" && name[4] != "scheduled_requests") ||
      table == "auth.users" || table == "auth.identities"
    rows = 0
    if (keep) print
    next
  }
  copying && $0 == "\\." {
    if (keep) { print; print table "\t" rows > counts }
    copying = 0
    next
  }
  copying { rows++; if (keep) print; next }
  /setval\(.*"auth"\./ { next }
  { print }
' "$out/all.sql" >"$out/data.sql"
rm "$out/all.sql"

for table in auth.users public.profiles public.watch_entries; do
  if ! awk -v t="$table" '$1 == t && $2 > 0 { found = 1 } END { exit !found }' "$out/counts.tsv"; then
    echo "The dump holds no row of $table." >&2
    exit 1
  fi
done
echo "Dumped $(wc -l <"$out/counts.tsv" | tr -d ' ') tables."
