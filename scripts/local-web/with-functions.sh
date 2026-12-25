#!/usr/bin/env bash
set -euo pipefail

supabase start -x studio,imgproxy,vector,logflare,mailpit
eval "$(supabase status -o env)"
export API_URL ANON_KEY

env_without_tmdb_token="$(mktemp)"
printf 'TMDB_ACCESS_TOKEN=\n' >"$env_without_tmdb_token"
supabase functions serve --env-file "$env_without_tmdb_token" >"${FUNCTIONS_LOG:-/dev/null}" 2>&1 &
functions_pid=$!
trap 'kill $functions_pid 2>/dev/null || true; wait $functions_pid 2>/dev/null || true; rm -f "$env_without_tmdb_token"' EXIT

until [ "$(curl -s -o /dev/null -w '%{http_code}' "$API_URL/functions/v1/sync-media")" = 401 ]; do
  kill -0 "$functions_pid" 2>/dev/null || { echo "supabase functions serve stopped before it was ready" >&2; exit 1; }
  sleep 1
done

"$@"
