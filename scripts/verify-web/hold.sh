#!/usr/bin/env bash
set -euo pipefail

run="$1"
web_pid="$(lsof -t -nP -iTCP:"${WEB_URL##*:}" -sTCP:LISTEN)"
printf 'hold_pid=%s\nweb_pid=%s\n' "$$" "$web_pid" >"$run/pids"
printf '{ "webUrl": "%s", "apiUrl": "%s", "anonKey": "%s" }\n' "$WEB_URL" "$API_URL" "$ANON_KEY" >"$run/app.json.new"
mv "$run/app.json.new" "$run/app.json"
exec tail -f /dev/null
