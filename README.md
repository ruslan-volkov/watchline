# Ostensibly

Personal Movie & Series tracking — "a lighter TV Time". React Native (Expo) + Supabase.

The app was called Watchline first: the repo and its identifiers keep `watchline` ([ADR 0037](docs/adr/0037-the-app-is-ostensibly-and-its-identifiers-stay-watchline.md)).

## Stack

- **Expo** (SDK 54, compatible with the installed Expo Go) + **expo-router** + TypeScript
- **Supabase** (Postgres, e-mail Auth, RLS)
- **TanStack Query** for server state
- **PostHog** for product analytics (`apps/mobile/src/lib/analytics.ts`), a no-op without `EXPO_PUBLIC_POSTHOG_KEY`
- Media data: **TMDB** (`packages/client/src/catalogue/tmdb.ts`) behind the `MediaProvider` interface. Falls back to the mock (`packages/client/src/catalogue/mock.ts`) automatically when `EXPO_PUBLIC_TMDB_ACCESS_TOKEN` is missing.

## Configuration

The repo names no Supabase project: `apps/mobile/.env` (not committed) decides which one the
app talks to, `apps/mobile/.env.local` overrides it, and `apps/mobile/scripts/use-local-backend.sh`
writes the latter to point at the local stack. Copy `apps/mobile/.env.example` →
`apps/mobile/.env` and fill in both variables.

To switch between hosted projects without editing files, keep one file per project in
`apps/mobile` (`.env.staging`, `.env.production`, both gitignored) holding at least
`EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`, and start Metro with
`npm run start:staging` or `npm run start:production`. `scripts/start-with-env.sh` loads the
named file into the shell, where it beats `.env` and `.env.local`, and clears Metro's cache.
Keys the named file leaves out still come from `.env`.

Coming from a checkout made before the app moved into `apps/mobile`? Expo only reads env
files from the app's folder: move your `.env` and `.env.local` from the repo root into
`apps/mobile/`, and delete the old root `ios/`.

> ⚠️ `EXPO_PUBLIC_*` variables are inlined at build time: after editing `.env`, restart
> Metro with a cleared cache — `npm start -- --clear` in `apps/mobile`.

Analytics from dev builds go to the same PostHog project, tagged `app_env=development`:
filter on that in PostHog rather than dropping them, otherwise the instrumentation can't be
checked anywhere.

The schema is versioned in [`supabase/migrations/`](supabase/migrations). Everything about the
hosted projects (migrations, Edge Functions, secrets, EAS builds, e-mail confirmation) is in
[`docs/deployment.md`](docs/deployment.md).

## Run

Needs Node 22.13+ or 24.3+ (`engines` in `package.json`); [`.nvmrc`](.nvmrc) pins 22.

The repo is an npm-workspaces monorepo: the Expo app lives in [`apps/mobile`](apps/mobile), the
pure rules and the generated database types in [`packages/domain`](packages/domain), the data
access (Supabase client factory, `api` functions, Catalogue, NAS requests, query keys, and the
TanStack Query hooks with their provider) in [`packages/client`](packages/client) (ADR 0006).
Install from the root (one install for every workspace), run the app from `apps/mobile`:

```bash
npm install
cd apps/mobile
npm start
```
Then `i` (iOS simulator), `a` (Android) or scan the QR code with the _Ostensibly Dev_ build.
`npm start` puts the dev build's own scheme (`watchlinedev://`) in the QR code: the default
`exp+watchline://` is also claimed by the staging build, and iOS may open that one instead.

- **Notifications** need a development build: remote push is inactive in Expo Go.
- **NAS**: it must be reachable from the phone (home Wi-Fi, Tailscale…). iOS only allows
  plain HTTP for an IP or a `.local` name; for a Tailscale name, switch to HTTPS
  (`tailscale serve`). Android isn't supported (plain HTTP is blocked by default).

The web app lives in [`apps/web`](apps/web) (ADR 0005), a Vite single-page app. Copy
`apps/web/.env.example` → `apps/web/.env.local`, fill in the Supabase URL and anon key
(`supabase status` prints the local stack's), then:

```bash
cd apps/web
npm run dev
```

## Local development (disposable backend)

The schema and the function run locally, without ever touching the cloud project.

```bash
supabase start                      # Postgres + Auth + Storage + Edge runtime (Docker)
supabase db reset                   # replays every migration on an empty database
cd apps/mobile
./scripts/use-local-backend.sh      # writes .env.local (takes precedence over .env)
npm start                           # the app talks to the local backend
```

`supabase db reset` is the schema's reproducibility test: it must pass without errors on an
empty database. What to know:

- **API grants** — `supabase/roles.sql` starts the database from the default grants of a hosted
  project, so a migration that forgets to revoke them fails `npm run test:db`. Each table's
  grants match its RLS policies; `anon` gets none, on purpose. A database started before that
  file existed needs a `supabase db reset`.
- **Scheduling** — `0018_digest_schedule.sql` declares the `pg_cron` job, which reads its
  secret and base URL from Vault at call time. Those two values are configuration, not
  schema: `supabase/seed.sql` sets them locally (and disables the job there — the digest
  posts to `exp.host`, so a dev stack with real tokens would reach real devices). To
  exercise it anyway:
  `select cron.alter_job((select jobid from cron.job where jobname = 'watchline-daily-digest'), active := true);`
  For a deployed project, see [`docs/deployment.md`](docs/deployment.md).
- **Function** — `supabase functions serve --env-file supabase/functions/.env`. Secrets are
  read from that file (not committed); the container only reloads them when `serve`
  (re)starts.
- **E-mail confirmation** — disabled by `config.toml` locally, whereas the cloud needs a
  click in the dashboard. E-mails stay in the local test mail server instead of reaching the
  recipient.
- **URLs and ports** — ask `supabase status` for them, don't hardcode them: they come from
  `config.toml`, and `supabase start -x <service>` can leave Studio or the mail server out
  (the e2e tests do).
- **⚠️ The stack is shared** — since `project_id` is in a versioned file, every worktree of
  the repo drives _the same_ containers. A `supabase db reset` therefore fails someone
  else's e2e run, and a `supabase stop` kills it outright. Check with
  `docker ps --filter name=watchline` before resetting.
- **NAS without a NAS** — `node apps/mobile/scripts/fake-arr.mjs` simulates Radarr (:7878) and Sonarr
  (:8989), API key `test-key`. The flow is covered by `apps/mobile/.maestro/nas-download.yaml`.
- **Hosts** — the iOS simulator shares the machine's `localhost`. An Android emulator wants
  `10.0.2.2`, a physical device the LAN IP:
  `apps/mobile/scripts/use-local-backend.sh 192.168.1.20`.

Back to the cloud: delete `apps/mobile/.env.local`.

## Checks

```bash
npm run typecheck             # typecheck every workspace, from the root
(cd apps/mobile && npx expo export --platform ios --output-dir /tmp/wl-export)   # sanity-check bundle
```
