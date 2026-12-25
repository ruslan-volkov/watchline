#!/usr/bin/env bash
set -euo pipefail

tree="$(cd "$1" && pwd)"
out="$(mkdir -p "$2" && cd "$2" && pwd)"
here="$(cd "$(dirname "$0")" && pwd)"
local_web="$here/../local-web"

cd "$tree"
exec "$local_web/with-functions.sh" "$local_web/with-web.sh" "${SCREENSHOT_PORT:-4190}" \
  bash -c 'exec npx tsx "$1" "$WEB_URL" "$2"' capture "$here/web.ts" "$out"
