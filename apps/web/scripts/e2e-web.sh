#!/usr/bin/env bash
# Runs the web's Playwright journey against the local Supabase stack, with the Edge
# Functions served on their fixtures. docs/workflows/e2e-web.yml runs it on every pull request,
# once a person moves it into .github/workflows/.
# Usage: apps/web/scripts/e2e-web.sh [playwright test args...]
set -euo pipefail

cd "$(dirname "$0")/.."

supabase start -x studio,imgproxy,vector,logflare,mailpit
eval "$(supabase status -o env)"
export API_URL ANON_KEY

# The web reaches the Catalogue through the catalogue function, and Tracking a Media goes
# through sync-media. Both must answer from their fixtures: an explicit env file without a
# TMDB token keeps supabase/functions/.env out of the run.
FUNCTIONS_ENV="$(mktemp)"
printf 'TMDB_ACCESS_TOKEN=\n' >"$FUNCTIONS_ENV"
supabase functions serve --env-file "$FUNCTIONS_ENV" >"${FUNCTIONS_LOG:-/dev/null}" 2>&1 &
FUNCTIONS_PID=$!
trap 'kill $FUNCTIONS_PID 2>/dev/null || true; rm -f "$FUNCTIONS_ENV"' EXIT
until [ "$(curl -s -o /dev/null -w '%{http_code}' "$API_URL/functions/v1/sync-media")" = 401 ]; do
  sleep 1
done

npx playwright test "$@"
