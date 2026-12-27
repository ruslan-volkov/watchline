---
name: screenshots
description: "Capture before/after screenshots of a visual change in the web and mobile apps, both themes, and post them on its pull request. Use when a pull request changes what a screen looks like: UI in apps/web or apps/mobile, packages/tokens, or visible text."
---

# Screenshots

A visual change is reviewed from **pairs**: the same screen before (`master`) and after (the pull request), side by side, in light and dark. The developer judges the change from the pairs on the pull request, so they need not open both apps in both themes. The scripts are in `scripts/screenshots/`.

## Which apps

- **Web**: the PR touches `apps/web`, `packages/tokens` or `packages/i18n`.
- **Mobile**: the PR touches `apps/mobile`, `packages/tokens` or `packages/i18n`. It needs Xcode and the iOS simulator. Where you have none (a factory run in GitHub Actions), capture the web only and write "Mobile screenshots pending: no simulator" in the PR body.

## Steps

1. **Two trees.** `git worktree add --detach <before> origin/master` and `git worktree add --detach <after> <PR head>`, then `npm ci` in each. Done when both install cleanly.
2. **Capture.** Run each script once per tree, writing to `<shots>/before` and `<shots>/after`:
   - `scripts/screenshots/capture-web.sh <tree> <dir>`: builds the tree's web app against the local stack, serves it and its Edge Functions, and shoots five screens per theme. Set `SCREENSHOT_BROWSER=chrome` when Playwright's own Chromium isn't installed.
   - `scripts/screenshots/capture-mobile.sh <tree> <dir>`: runs `scripts/screenshots/mobile.yaml` through the tree's `npm run test:e2e`, once per theme, so it builds and installs that tree's app. About 6 minutes per tree. It holds one e2e slot for both themes (`apps/mobile/.maestro/README.md`), and waits when both are taken.

   Done when `before` and `after` hold the same file names.
3. **Pair.** `npx tsx scripts/screenshots/pair.ts <shots>/before <shots>/after <shots>/pairs`.
4. **Look.** Read every pair. Keep the ones where the change shows, and every pair where something looks broken. When the changed screen is not among the default screens, extend `web.ts` or `mobile.yaml` in the same PR and capture again. Done when each visual change in the diff appears in at least one kept pair, in both themes.
5. **Publish.** Move the kept pairs to their own folder, then `scripts/screenshots/publish.sh <PR number> <folder>`. It commits them to the `screenshots` branch (images only, never merged) and prints the Markdown for each.
6. **Comment.** `gh pr comment <PR number>` with: what "before" and "after" are (commits, device, viewport), the printed Markdown grouped by app and theme, and two or three lines on what changed and whether anything looks wrong.
7. **Clean up.** `git worktree remove --force` both trees.
