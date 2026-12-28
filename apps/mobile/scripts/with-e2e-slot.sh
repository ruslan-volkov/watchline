#!/usr/bin/env bash
set -euo pipefail

if [ $# -eq 0 ]; then
  echo "Usage: with-e2e-slot.sh <command> [args]" >&2
  exit 1
fi

export LC_ALL=en_US.UTF-8
tree="$(cd "$(dirname "$0")/../../.." && pwd)"
export E2E_STATE="$HOME/Library/Caches/watchline-e2e"

slot_is_free() {
  exec 9>>"$E2E_STATE/slot-$1/lock"
  lockf -s -t 0 9
}

take_slot() {
  local holders printed=
  mkdir -p "$E2E_STATE/slot-1" "$E2E_STATE/slot-2"
  while true; do
    for slot in 1 2; do
      if slot_is_free "$slot"; then return; fi
    done
    holders="$(cat "$E2E_STATE"/slot-*/holder 2>/dev/null || true)"
    if [ "$holders" != "$printed" ]; then
      printf 'Both e2e slots are taken, waiting for one. Held by:\n%s\n' "$holders" >&2
      printed="$holders"
    fi
    sleep 5
  done
}

started_at() {
  ps -o lstart= -p "$1" 2>/dev/null || true
}

run_in_own_group() {
  set -m
  "$@" 9>&- </dev/null &
  group=$!
  set +m
  echo "$group $(started_at "$group")" >>"$slot_dir/groups"
}

group_is_alive() {
  kill -0 -- "-$1" 2>/dev/null
}

stop_group() {
  local seconds=0
  kill -TERM -- "-$1" 2>/dev/null || return 0
  while group_is_alive "$1" && [ "$seconds" -lt 10 ]; do
    sleep 1
    seconds=$((seconds + 1))
  done
  kill -KILL -- "-$1" 2>/dev/null || true
}

stop_recorded_groups() {
  [ -f "$slot_dir/groups" ] || return 0
  local group start now
  while read -r group start; do
    now="$(started_at "$group" | xargs)"
    if [ -z "$now" ] || [ "$now" = "$(echo "$start" | xargs)" ]; then stop_group "$group"; fi
  done <"$slot_dir/groups"
  rm -f "$slot_dir/groups"
}

release_slot() {
  trap '' INT TERM HUP
  stop_recorded_groups
  rm -f "$slot_dir/holder"
}

stop_ios_offering_to_save_passwords() {
  local container='data/Containers/Shared/SystemGroup/systemgroup.com.apple.configurationprofiles'
  local settings="$HOME/Library/Developer/CoreSimulator/Devices/$E2E_UDID/$container/Library/ConfigurationProfiles/UserSettings.plist"
  local offers=':restrictedBool:allowPasswordAutoFill:value'
  if [ "$(/usr/libexec/PlistBuddy -c "Print $offers" "$settings" 2>/dev/null || true)" = false ]; then return; fi
  xcrun simctl shutdown "$E2E_UDID"
  /usr/libexec/PlistBuddy -c "Set $offers false" "$settings" >/dev/null 2>&1 ||
    /usr/libexec/PlistBuddy -c "Add $offers bool false" "$settings"
  xcrun simctl bootstatus "$E2E_UDID" -b >/dev/null
}

prepare_simulator() {
  local name="Ostensibly e2e $slot"
  E2E_UDID="$(xcrun simctl list devices available | sed -nE "s/^ *$name \(([0-9A-F-]{36})\).*/\1/p" | head -1)"
  [ -n "$E2E_UDID" ] || E2E_UDID="$(xcrun simctl create "$name" 'iPhone 17 Pro')"
  export E2E_UDID
  xcrun simctl bootstatus "$E2E_UDID" -b >/dev/null
  stop_ios_offering_to_save_passwords
  xcrun simctl ui "$E2E_UDID" appearance light
}

copy_supabase_project() {
  mkdir -p "$project/supabase"
  rsync -a --delete --exclude .temp --exclude '.env*' "$tree/supabase/" "$project/supabase/"
  sed -E \
    -e "s/^project_id = .*/project_id = \"watchline-e2e-slot-$slot\"/" \
    -e "s/^((shadow_)?port) = 253([0-9]{2})$/\1 = $port_prefix\3/" \
    -e "s/^inspector_port = .*/inspector_port = ${port_prefix}30/" \
    "$tree/supabase/config.toml" >"$project/supabase/config.toml"
}

database_fingerprint() {
  (
    cd "$project/supabase"
    supabase --version
    find config.toml migrations seed.sql roles.sql templates -type f | sort | xargs shasum
  ) | shasum
}

start_stack() {
  local wanted stamp="$slot_dir/database"
  wanted="$(database_fingerprint)"
  if [ "$(cat "$stamp" 2>/dev/null || true)" != "$wanted" ]; then
    rm -f "$stamp"
    supabase stop --no-backup --workdir "$project"
  fi
  supabase start --workdir "$project" -x studio,imgproxy,vector,logflare,mailpit,edge-runtime
  echo "$wanted" >"$stamp"
  eval "$(supabase status --workdir "$project" -o env)"
  export API_URL ANON_KEY
}

serve_functions() {
  local env_without_tmdb_token="$slot_dir/functions.env" functions_log="$slot_dir/functions.log"
  printf 'TMDB_ACCESS_TOKEN=\n' >"$env_without_tmdb_token"
  run_in_own_group supabase functions serve --workdir "$project" \
    --env-file "$env_without_tmdb_token" >"$functions_log" 2>&1
  until [ "$(curl -s -o /dev/null -w '%{http_code}' "$API_URL/functions/v1/sync-media")" = 401 ]; do
    group_is_alive "$group" || { echo "supabase functions serve stopped, see $functions_log" >&2; exit 1; }
    sleep 1
  done
}

serve_fake_arr() {
  export RADARR_PORT="${port_prefix}31" SONARR_PORT="${port_prefix}32"
  run_in_own_group node "$tree/apps/mobile/scripts/fake-arr.mjs" >"$slot_dir/fake-arr.log" 2>&1
}

take_slot
slot_dir="$E2E_STATE/slot-$slot"
project="$slot_dir/project"
port_prefix="$((253 + slot))"

trap release_slot EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
trap 'exit 129' HUP
echo "  slot $slot: $tree (pid $$)" >"$slot_dir/holder"
echo "Using e2e slot $slot"
caffeinate -i -w $$ 9>&- &

stop_recorded_groups
copy_supabase_project
start_stack
prepare_simulator
serve_functions
serve_fake_arr

run_in_own_group "$@"
wait "$group"
