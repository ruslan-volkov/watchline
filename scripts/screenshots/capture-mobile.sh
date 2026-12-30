#!/usr/bin/env bash
set -euo pipefail

tree="$(cd "$1" && pwd)"
out="$(mkdir -p "$2" && cd "$2" && pwd)"
flow="$(cd "$(dirname "$0")" && pwd)/mobile.yaml"

if [ -z "${E2E_UDID:-}" ]; then
  exec "$tree/apps/mobile/scripts/with-e2e-slot.sh" "$0" "$tree" "$out"
fi

for theme in light dark; do
  xcrun simctl ui "$E2E_UDID" appearance "$theme"
  (cd "$tree" && npm run test:e2e -- --test-output-dir "$out/raw-$theme" "$flow")
  find "$out/raw-$theme" -path '*takeScreenshot*' -name '*.png' | while read -r shot; do
    cp "$shot" "$out/mobile-$theme-$(basename "$shot")"
  done
  rm -rf "$out/raw-$theme"
done
