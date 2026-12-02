#!/usr/bin/env bash
# Builds the app against the local Supabase stack and runs the Maestro flows on the
# iOS simulator. See .maestro/README.md.
set -euo pipefail

cd "$(dirname "$0")/.."

DEVICE="${E2E_DEVICE:-iPhone 17 Pro}"

# CocoaPods crashes on a non-UTF-8 locale.
export LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8

# Homebrew's JDK is keg-only, so Maestro would find macOS's java stub instead.
if [ -d /opt/homebrew/opt/openjdk ]; then
  export JAVA_HOME=/opt/homebrew/opt/openjdk
  export PATH="$JAVA_HOME/bin:$PATH"
fi

supabase start -x studio,imgproxy,vector,logflare,mailpit,edge-runtime
eval "$(supabase status -o env)"

# Release embeds the JS bundle, so the app needs no Metro server. EXPO_PUBLIC_* are baked
# in at bundle time; shell values win over .env, so the build can't pick up prod keys.
export APP_VARIANT=development
export EXPO_PUBLIC_SUPABASE_URL="$API_URL"
export EXPO_PUBLIC_SUPABASE_ANON_KEY="$ANON_KEY"
export EXPO_PUBLIC_TMDB_ACCESS_TOKEN=
export EXPO_PUBLIC_POSTHOG_KEY=

# ios/ is generated and git-ignored.
[ -d ios ] || npx expo prebuild --platform ios --no-install

# Build the app and every pod for iOS 16+. Recent Xcode rejects pod targets older than iOS 15,
# and Xcode 27 fails to compile expo-router 55 at SDK 55's 15.1 minimum (UIAction.subtitle
# resolves to an iOS 16 API). The app target must match, or it can't import the iOS 16
# modules. Only this local simulator build is raised; EAS builds with Xcode 26 and keeps
# 15.1. SDK 56 raises Expo's minimum to 16.4, which makes this redundant.
python3 - <<'EOF'
import json, re

path = "ios/Podfile.properties.json"
props = json.load(open(path))
props["ios.deploymentTarget"] = "16.0"
json.dump(props, open(path, "w"), indent=2)

path = "ios/WatchlineDev.xcodeproj/project.pbxproj"
src = open(path).read()
open(path, "w").write(re.sub(r"IPHONEOS_DEPLOYMENT_TARGET = 15\.\d+;", "IPHONEOS_DEPLOYMENT_TARGET = 16.0;", src))

path = "ios/Podfile"
src = open(path).read()
marker = "# Floor pod targets at iOS 16 for Xcode 27."
anchor = "      :ccache_enabled => ccache_enabled?(podfile_properties),\n    )\n"
if marker not in src:
    assert anchor in src, "Podfile layout changed: update the patch in scripts/e2e-ios.sh"
    patch = (
        f"    {marker}\n"
        "    installer.pods_project.targets.each do |t|\n"
        "      t.build_configurations.each do |c|\n"
        "        c.build_settings['IPHONEOS_DEPLOYMENT_TARGET'] = '16.0' if c.build_settings['IPHONEOS_DEPLOYMENT_TARGET'].to_f < 16.0\n"
        "      end\n"
        "    end\n"
    )
    open(path, "w").write(src.replace(anchor, anchor + patch))
EOF
(cd ios && pod install)

# `expo run:ios` insists on opening Simulator.app, which not every Xcode install ships,
# so drive the simulator headlessly instead.
xcrun simctl boot "$DEVICE" 2>/dev/null || true
xcodebuild -workspace ios/WatchlineDev.xcworkspace -scheme WatchlineDev \
  -configuration Release -destination "platform=iOS Simulator,name=$DEVICE" \
  -derivedDataPath ios/build build -quiet
xcrun simctl install booted ios/build/Build/Products/Release-iphonesimulator/WatchlineDev.app

# Stand-ins for Radarr and Sonarr, for the NAS flow.
node scripts/fake-arr.mjs >/dev/null &
FAKE_ARR_PID=$!

# Adding a title (sync-media) and the recommendations flow go through Edge Functions. This
# takes over the local stack's function runtime, from anything else serving functions on it.
# sync-media must answer from its fixtures, the same Media as the app's offline search: an
# explicit env file without a TMDB token keeps supabase/functions/.env out of the run.
FUNCTIONS_ENV="$(mktemp)"
printf 'TMDB_ACCESS_TOKEN=\n' >"$FUNCTIONS_ENV"
supabase functions serve --env-file "$FUNCTIONS_ENV" >/dev/null 2>&1 &
FUNCTIONS_PID=$!
trap 'kill $FAKE_ARR_PID $FUNCTIONS_PID 2>/dev/null || true; rm -f "$FUNCTIONS_ENV"' EXIT
until [ "$(curl -s -o /dev/null -w '%{http_code}' "$API_URL/functions/v1/sync-media")" = 401 ]; do
  sleep 1
done

maestro test -e API_URL="$API_URL" -e ANON_KEY="$ANON_KEY" .maestro
