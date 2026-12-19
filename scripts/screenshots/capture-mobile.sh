#!/usr/bin/env bash
set -euo pipefail

tree="$(cd "$1" && pwd)"
out="$(mkdir -p "$2" && cd "$2" && pwd)"
flow="$(cd "$(dirname "$0")" && pwd)/mobile.yaml"
device="${E2E_DEVICE:-iPhone 17 Pro}"

xcrun simctl boot "$device" 2>/dev/null || true
trap 'xcrun simctl ui booted appearance light' EXIT

for theme in light dark; do
  xcrun simctl ui booted appearance "$theme"
  (cd "$tree" && npm run test:e2e -- --test-output-dir "$out/raw-$theme" "$flow")
  find "$out/raw-$theme" -path '*takeScreenshot*' -name '*.png' | while read -r shot; do
    cp "$shot" "$out/mobile-$theme-$(basename "$shot")"
  done
  rm -rf "$out/raw-$theme"
done
