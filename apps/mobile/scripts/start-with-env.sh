#!/usr/bin/env bash
# Start Metro against one backend, chosen by name: loads apps/mobile/.env.<name> into the
# shell, then runs `expo start`. Shell values beat every .env file Expo reads (.env,
# .env.local), so the named file wins for the keys it sets; the others still come from .env.
#   npm run start:staging       # .env.staging
#   npm run start:production    # .env.production
# --clear: EXPO_PUBLIC_* values are inlined into the bundle, so Metro's cache from another
# backend would keep the old ones.
set -euo pipefail
cd "$(dirname "$0")/.."

name="${1:?usage: start-with-env.sh <name> [expo start args...]}"
shift
file=".env.$name"

if [ ! -f "$file" ]; then
  echo "No $file in apps/mobile. Copy .env.example to $file and fill in its project's values." >&2
  exit 1
fi

set -a
# shellcheck disable=SC1090
. "./$file"
set +a

echo "Starting against $file -> ${EXPO_PUBLIC_SUPABASE_URL:-(no EXPO_PUBLIC_SUPABASE_URL)}"
exec npx expo start --dev-client --scheme watchlinedev --clear "$@"
