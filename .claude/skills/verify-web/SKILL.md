---
name: verify-web
description: "Drive a feature of the web app locally the way a person would, and save proof that it works, on screen and in the database. Use after changing how apps/web, or a package or Edge Function it uses, behaves, or when asked to check a web feature."
---

# Verify a web feature

**Proof** is the user's action, the state it leaves on screen, and the row it leaves in the database. This skill starts this tree's web app against the local Supabase stack, drives one feature in Chromium, and keeps the proof.

It checks the feature you just changed, once. Two neighbours do other jobs: the journeys in `apps/web/e2e/` are fixed regression tests (`npm run test:e2e:web`), and the `screenshots` skill posts before/after pictures of a visual change.

## The stack is shared

Every worktree on this Mac uses the same local Supabase stack, and its Edge Functions run for one tree at a time.

- **Wait while another run has it.** `doctor.sh stack` lists who is using it. Poll until it passes; their processes are theirs to stop.
- **Leave it up and keep its data.** `down.sh` stops what your run started, by process id. `supabase stop` and `supabase db reset` would take the stack from everyone, so they are never yours to run.
- **Local and fixtures only.** The scripts point the build at `127.0.0.1` and serve the Edge Functions with no TMDB token. Never point them at staging or production, or at `supabase/functions/.env`.

## Steps

Run from the repo root, after `npm ci`. Use a new run directory each time, such as `/tmp/verify-web/<feature>-<n>`; it is `<run>` below.

1. **Read the feature.** Find its row in `docs/features.md`, the only feature list, then its component in `apps/web/src/` and its labels in `apps/web/src/i18n/messages.ts`. List every way a person reaches it, and what each should leave on screen and in the database. Done when each entry point has both expectations.
2. **Check.** `scripts/verify-web/doctor.sh stack`: read-only. If Docker is off, `open -g -a Docker` and check again. A `note` about migrations matters when your feature needs one that is missing: `supabase migration up --local` adds those already on `master`; ask before adding an unmerged one, since every worktree gets it. Done when it exits 0.
3. **Start.** `scripts/verify-web/up.sh <run>`: builds this tree, serves it on port 4191 (`VERIFY_WEB_PORT` changes it) and runs the doctor on it. Done when every line reads `ok` or `note`. After you edit the source, `down.sh` then `up.sh` again: the app is a build, not a dev server.
4. **Drive.** Write `<run>/<feature>.mts` as below and run `npx tsx <run>/<feature>.mts <run>`. When anything looks off, first run `scripts/verify-web/doctor.sh app <run>`. Done when it prints `PASSED` for every entry point from step 1; name any you left out and why.
5. **Look.** Open every screenshot in `<run>/evidence/<feature>/`, and read `console.txt` for errors. Done when each picture shows what its step claims.
6. **Stop.** `scripts/verify-web/down.sh <run>`, also after a failed run. Done when the port is free and the evidence is still there.
7. **Report.** Give the proof: what you did, what the screen and the rows showed, and the evidence path. On a pull request, `scripts/screenshots/publish.sh <PR number> <folder of PNGs>` hosts the pictures and prints their Markdown. A bug in the app is a finding: report it with its evidence and keep the drive script failing.

## The drive script

```ts
import { drive, expect } from '<repo>/scripts/verify-web/drive.ts';

await drive('track-from-search', async ({ page, user, signIn, step, rows }) => {
  await signIn();
  await page.getByRole('searchbox', { name: 'Search' }).fill('comet');
  await page.getByRole('button', { name: 'Add Comet as…' }).click();
  await page.getByRole('button', { name: 'Watching', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Remove Comet from your lists' })).toBeVisible();
  await step('tracked');
  const entry = rows(
    'entry',
    `select e.status from watch_entries e join auth.users u on u.id = e.user_id where u.email = '${user.email}'`,
  );
  expect(entry).toContain('watching');
});
```

- `user` is a new account, signed out. Call `signIn()`, or leave it out to act as a Guest.
- `step(name)` saves a screenshot and the page's ARIA tree. Take one before the action and one after.
- `rows(name, sql)` runs read-only SQL, saves the query with its result, and returns the text. Filter by `user.email`: other runs' data is in there too.
- A third argument takes Playwright context options: `{ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }` for the phone layout, `{ colorScheme: 'dark' }`, `{ locale: 'fr-FR' }`.
- `SCREENSHOT_BROWSER=chrome` uses Chrome when Playwright's Chromium isn't installed.

## Driving notes

- Act through the interface only: roles and visible names, as in `apps/web/e2e/journey.e2e.ts`. SQL and the API are for reading the result.
- The Catalogue is the fixtures in `supabase/functions/sync-media/fixtures.ts`, with English titles in an `en-US` page: High Tide (`/media/tv/200001`), Office 14, Comet.
- Wait on what the person would see, or poll the rows with `expect.poll`; a click returns before its write lands.
- Reload before the last check, so it reads the database and not the page's cache.
- A Remove from search is sent only when its toast closes, and that toast stays until it is dismissed (ADR 0014). Until then the row is still in the database, and a reload drops the Remove.
