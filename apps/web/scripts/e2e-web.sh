#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

exec ../../scripts/local-web/with-functions.sh npx playwright test "$@"
