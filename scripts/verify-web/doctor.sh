#!/usr/bin/env bash
set -uo pipefail

mode="${1:-stack}"
tree="$(cd "$(dirname "$0")/../.." && pwd)"
project="$(sed -nE 's/^project_id = "(.*)"/\1/p' "$tree/supabase/config.toml")"
api="http://127.0.0.1:$(sed -nE '/^\[api\]/,/^\[api\./s/^port = ([0-9]+)/\1/p' "$tree/supabase/config.toml")"
failed=0
stack_users='^ *[0-9]+ ([^ ]*/)?(supabase (functions serve|start|stop|test|db|migration)|(node|bash) [^ ]*(playwright(/cli\.js)? test|(e2e-(web|ios)|capture-(web|mobile)|with-(functions|web))\.sh)|java .*maestro)'

ok() { echo "ok    $1"; }
note() { echo "note  $1"; }
bad() { echo "BAD   $1"; failed=1; }
check() { if eval "$2"; then ok "$1"; else bad "$1"; fi; }
http() { curl -s -m 5 -o /dev/null -w '%{http_code}' "$1"; }
sql() { docker exec -e PGOPTIONS='-c default_transaction_read_only=on' "supabase_db_$project" psql -U postgres -Atc "$1"; }

stack_is_free() {
  local users
  users="$(ps -axo pid=,command= | grep -E "$stack_users")"
  [ -z "$users" ] || { bad "another run is using the stack:"; echo "$users" | cut -c1-160; }
  users="$(lsof -nP +c0 -iTCP@127.0.0.1:"${api##*:}" -sTCP:ESTABLISHED 2>/dev/null | awk 'NR > 1 && $1 !~ /^com\.docke/ { print $1, $2 }' | sort -u)"
  [ -z "$users" ] || { bad "a program is connected to $api:"; echo "$users"; }
  [ "$failed" = 1 ] || ok "no other run is using the stack"
}

migrations_match() {
  local here there missing extra
  here="$(ls "$tree/supabase/migrations" | sed -E 's/_.*//' | sort)"
  there="$(sql 'select version from supabase_migrations.schema_migrations' | sort)"
  missing="$(comm -23 <(echo "$here") <(echo "$there") | xargs)"
  extra="$(comm -13 <(echo "$here") <(echo "$there") | xargs)"
  [ -z "$missing" ] || note "this tree's migrations not in the database: $missing"
  [ -z "$extra" ] || note "the database has migrations from another branch: $extra"
  [ -n "$missing$extra" ] || ok "the database has exactly this tree's migrations"
}

stack_is_healthy() {
  check "auth answers on $api" '[ "$(http "$api/auth/v1/health")" = 200 ] || [ "$(http "$api/auth/v1/health")" = 401 ]'
  check "the database answers" '[ "$(sql "select 1")" = 1 ]'
  migrations_match
}

app_is_ours() {
  local run="$1" hold_pid='' web_pid='' port functions="supabase_edge_runtime_$project"
  [ -f "$run/pids" ] && [ -f "$run/app.json" ] || { bad "no app is running for $run"; return; }
  . "$run/pids"
  port="$(sed -nE 's/.*"webUrl": "[^"]*:([0-9]+)".*/\1/p' "$run/app.json")"
  check "port $port belongs to the process this run started" '[ "$(lsof -t -nP -iTCP:$port -sTCP:LISTEN)" = "$web_pid" ]'
  check "it serves this tree" 'lsof -a -p "$web_pid" -d cwd -Fn | grep -qxF "n$tree/apps/web"'
  check "the page is this tree's build" 'curl -s "http://127.0.0.1:$port" | cmp -s - "$tree/apps/web/dist/index.html"'
  check "the build is newer than the source" '[ -z "$(find "$tree"/apps/web/src "$tree"/packages/*/src -newer "$tree/apps/web/dist/index.html" -type f)" ]'
  check "the build talks to $api" 'grep -rqF "$api" "$tree"/apps/web/dist/assets --include="*.js"'
  check "the functions answer" '[ "$(http "$api/functions/v1/sync-media")" = 401 ]'
  check "the functions are this tree's" 'docker inspect "$functions" --format "{{range .Mounts}}{{println .Source}}{{end}}" | grep -qF "$tree/supabase/functions"'
  check "the functions have no TMDB token" 'docker exec "$functions" sh -c "[ -z \"\$TMDB_ACCESS_TOKEN\" ]"'
}

if ! docker info >/dev/null 2>&1; then
  bad "Docker is not running"
elif [ "$mode" = app ]; then
  stack_is_healthy
  app_is_ours "$(cd "$2" && pwd)"
else
  stack_is_free
  if [ -n "$(docker ps -q --filter "name=supabase_db_$project")" ]; then
    stack_is_healthy
  else
    note "the stack is stopped: up.sh starts it"
  fi
fi
exit "$failed"
