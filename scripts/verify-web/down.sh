#!/usr/bin/env bash
set -euo pipefail

run="$(cd "$1" && pwd)"
[ -f "$run/pids" ] || { echo "$run has no app running"; exit 0; }
. "$run/pids"

if [ "$(ps -o command= -p "$hold_pid" 2>/dev/null)" = "tail -f /dev/null" ]; then
  outer="$(ps -o ppid= -p "$(ps -o ppid= -p "$hold_pid" | tr -d ' ')" | tr -d ' ')"
  kill "$hold_pid"
  while kill -0 "$outer" 2>/dev/null; do sleep 1; done
fi
rm -f "$run/pids" "$run/app.json"
echo "stopped the app and its functions; the Supabase stack stays up; evidence in $run"
