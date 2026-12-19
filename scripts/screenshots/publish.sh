#!/usr/bin/env bash
set -euo pipefail

pr="$1"
pairs="$(cd "$2" && pwd)"
repo="$(gh repo view --json nameWithOwner -q .nameWithOwner)"
work="$(mktemp -d)"

git fetch -q origin screenshots
git worktree add -q --detach "$work" origin/screenshots
trap 'git worktree remove --force "$work"' EXIT

mkdir -p "$work/pr-$pr"
cp "$pairs"/*.png "$work/pr-$pr/"
git -C "$work" add -A
LEFTHOOK=0 git -C "$work" commit -q -m "Screenshots for #$pr"
git -C "$work" push -q origin HEAD:screenshots
sha="$(git -C "$work" rev-parse --short HEAD)"

for shot in "$pairs"/*.png; do
  name="$(basename "$shot" .png)"
  printf '**%s**\n![%s](https://raw.githubusercontent.com/%s/%s/pr-%s/%s.png)\n\n' \
    "$name" "$name" "$repo" "$sha" "$pr" "$name"
done
