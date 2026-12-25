#!/usr/bin/env bash
set -euo pipefail

port="$1"
shift
tree="$(git rev-parse --show-toplevel)"
vite="$tree/node_modules/.bin/vite"
export WEB_URL="http://127.0.0.1:$port"

if lsof -nP -iTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1; then
  echo "port $port is taken: pick another" >&2
  exit 1
fi

(
  cd "$tree/apps/web"
  VITE_SUPABASE_URL="$API_URL" VITE_SUPABASE_ANON_KEY="$ANON_KEY" VITE_POSTHOG_KEY='' "$vite" build >/dev/null
)
(cd "$tree/apps/web" && exec "$vite" preview --host 127.0.0.1 --port "$port" --strictPort >/dev/null 2>&1) &
web_pid=$!
trap 'kill $web_pid 2>/dev/null || true' EXIT

until curl -sf -o /dev/null "$WEB_URL"; do
  kill -0 "$web_pid" 2>/dev/null || { echo "vite preview stopped before it was ready" >&2; exit 1; }
  sleep 1
done

"$@"
