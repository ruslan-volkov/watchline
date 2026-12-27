#!/usr/bin/env bash
set -euo pipefail

if [ -z "${E2E_UDID:-}" ]; then
  exec "$(dirname "$0")/with-e2e-slot.sh" "$0" "$@"
fi

cd "$(dirname "$0")/.."

# CocoaPods crashes on a non-UTF-8 locale.
export LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8

# Homebrew's JDK is keg-only, so Maestro would find macOS's java stub instead.
if [ -d /opt/homebrew/opt/openjdk ]; then
  export JAVA_HOME=/opt/homebrew/opt/openjdk
  export PATH="$JAVA_HOME/bin:$PATH"
fi

# Release embeds the JS bundle, so the app needs no Metro server. EXPO_PUBLIC_* are baked
# in at bundle time; shell values win over .env, so the build can't pick up prod keys.
export APP_VARIANT=development
export EXPO_PUBLIC_SUPABASE_URL="$API_URL"
export EXPO_PUBLIC_SUPABASE_ANON_KEY="$ANON_KEY"
export EXPO_PUBLIC_TMDB_ACCESS_TOKEN=
export EXPO_PUBLIC_POSTHOG_KEY=

take_machine_lock() {
  exec 8>>"$E2E_STATE/$1.lock"
  lockf -s -t 0 8 && return
  echo "Waiting for another run's $1"
  lockf -s 8
}

release_machine_lock() {
  exec 8>&-
}

build_and_install() {
  # ios/ is generated and git-ignored. After an Expo SDK upgrade, delete it so it's regenerated.
  [ -d ios ] || npx expo prebuild --platform ios --no-install

  (cd ios && pod install)

  # `expo run:ios` insists on opening Simulator.app, which not every Xcode install ships,
  # so drive the simulator headlessly instead.
  xcodebuild -workspace ios/OstensiblyDev.xcworkspace -scheme OstensiblyDev \
    -configuration Release -destination "platform=iOS Simulator,id=$E2E_UDID" \
    -derivedDataPath ios/build build -quiet
  xcrun simctl install "$E2E_UDID" ios/build/Build/Products/Release-iphonesimulator/OstensiblyDev.app
}

driver_is_listening() {
  local driver
  driver="$(pgrep -f "$E2E_UDID/.*/maestro-driver-iosUITests-Runner" | head -1)"
  [ -n "$driver" ] && lsof -nP -a -p "$driver" -iTCP -sTCP:LISTEN >/dev/null 2>&1
}

run_maestro() {
  local maestro_pid
  driver_started=false
  take_machine_lock maestro-startup
  xcrun simctl terminate "$E2E_UDID" dev.mobile.maestro-driver-iosUITests.xctrunner 2>/dev/null || true
  maestro --udid "$E2E_UDID" test -e API_URL="$API_URL" -e ANON_KEY="$ANON_KEY" \
    -e RADARR_PORT="$RADARR_PORT" -e SONARR_PORT="$SONARR_PORT" "$@" 8>&- &
  maestro_pid=$!
  while kill -0 "$maestro_pid" 2>/dev/null; do
    if driver_is_listening; then
      driver_started=true
      break
    fi
    sleep 1
  done
  release_machine_lock
  wait "$maestro_pid"
}

take_machine_lock build
build_and_install 8>&-
release_machine_lock

[ $# -gt 0 ] || set -- .maestro
export MAESTRO_DRIVER_STARTUP_TIMEOUT=300000
status=0
run_maestro "$@" || status=$?
if [ "$status" -ne 0 ] && [ "$driver_started" = false ]; then
  echo "Maestro's driver did not start, trying once more"
  status=0
  run_maestro "$@" || status=$?
fi
exit "$status"
