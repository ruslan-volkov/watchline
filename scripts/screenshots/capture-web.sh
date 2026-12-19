#!/usr/bin/env bash
set -euo pipefail

tree="$(cd "$1" && pwd)"
out="$(mkdir -p "$2" && cd "$2" && pwd)"
here="$(cd "$(dirname "$0")" && pwd)"
port="${SCREENSHOT_PORT:-4190}"

cd "$tree"
supabase start -x studio,imgproxy,vector,logflare,mailpit
eval "$(supabase status -o env)"
export API_URL ANON_KEY

functions_env="$(mktemp)"
printf 'TMDB_ACCESS_TOKEN=\n' >"$functions_env"
supabase functions serve --env-file "$functions_env" >/dev/null 2>&1 &
functions_pid=$!
trap 'kill $functions_pid 2>/dev/null || true; pkill -f "vite preview --host 127.0.0.1 --port $port" || true; rm -f "$functions_env"' EXIT

cd apps/web
VITE_SUPABASE_URL="$API_URL" VITE_SUPABASE_ANON_KEY="$ANON_KEY" npx vite build >/dev/null
npx vite preview --host 127.0.0.1 --port "$port" --strictPort >/dev/null 2>&1 &

until [ "$(curl -s -o /dev/null -w '%{http_code}' "$API_URL/functions/v1/sync-media")" = 401 ]; do
  sleep 1
done
until curl -s -o /dev/null "http://127.0.0.1:$port"; do
  sleep 1
done

npx tsx "$here/web.ts" "http://127.0.0.1:$port" "$out"
