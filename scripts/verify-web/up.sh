#!/usr/bin/env bash
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
run="$(mkdir -p "$1" && cd "$1" && pwd)"
port="${VERIFY_WEB_PORT:-4191}"
cd "$here/../.."

if [ -f "$run/pids" ]; then
  echo "$run already has an app: down.sh it first, or use another run directory" >&2
  exit 1
fi
"$here/doctor.sh" stack
rm -f "$run/app.json"

FUNCTIONS_LOG="$run/functions.log" nohup scripts/local-web/with-functions.sh \
  scripts/local-web/with-web.sh "$port" "$here/hold.sh" "$run" >"$run/up.log" 2>&1 </dev/null &
outer=$!

until [ -f "$run/app.json" ]; do
  kill -0 "$outer" 2>/dev/null || { cat "$run/up.log" >&2; exit 1; }
  sleep 1
done
"$here/doctor.sh" app "$run"
