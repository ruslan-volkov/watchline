# Expo

APIs change between Expo SDKs. Before writing Expo code, read the SDK major from the `expo` version in `package.json` and use the docs for that version: `https://docs.expo.dev/versions/v<major>.0.0/`.

## Verification checks

Do these checks in this order before you report a code change as complete:

1. `npx jest <path>` for each test file you changed
2. `npm run typecheck`
3. `npm run check` (Biome lint and format, then the workspace boundaries with dependency-cruiser)
4. `npm run test:e2e` (Maestro, 6 to 8 minutes, not in CI), only when your change touches a screen or an `apps/mobile/.maestro/` flow. In an `/implement-spec` ticket, skip it and list the flows your change touches in your summary: the orchestrator runs the suite once on the integration branch.

Before a pull request is marked ready for review, run the full `npm run test:e2e` once on its branch when it changes what the e2e build or its local stack reads: `apps/mobile/` outside `scripts/` (but `scripts/e2e-ios.sh` counts), `packages/`, `supabase/migrations/`, `supabase/seed.sql`, `supabase/config.toml`, or dependencies. A branch touching only docs, CI, agent skills, Edge Functions (the e2e stack runs without them) or dev scripts goes ready without it.

## Effect

Before writing Effect code, read `node_modules/effect/AGENTS.md`. Look up a specific API by searching `node_modules/effect/src` for its name and reading only the matching lines. Never open a `src` file whole.

## Agent skills

### Issue tracker

Issues and specs live in GitHub Issues on `ruslan-volkov/watchline`, managed with the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
