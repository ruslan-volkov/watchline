# Watchline

Personal Movie & Series tracking — "a lighter TV Time". React Native (Expo) + Supabase.
See [PLAN.md](PLAN.md) for the full product vision.

## Stack

- **Expo** (SDK 54, compatible with the installed Expo Go) + **expo-router** + TypeScript
- **Supabase** (Postgres, e-mail Auth, RLS)
- **TanStack Query** for server state
- **PostHog** for product analytics (`src/lib/analytics.ts`), a no-op without `EXPO_PUBLIC_POSTHOG_KEY`
- Media data: **TMDB** (`src/media/tmdb.ts`) behind the `MediaProvider` interface. Falls back to the mock (`src/media/mock.ts`) automatically when `EXPO_PUBLIC_TMDB_ACCESS_TOKEN` is missing.

## Implemented scope (Phase 1 — core)

E-mail auth + onboarding, Media Search & add, Statuses (Plan to Watch / Watching / Completed),
Episode-by-Episode Progress with **Cascade** (toast ≤ 5, dialog > 5, tapping again
Unmarks), 5-star Rating + notes, Timeline grouped by how soon, filterable Watchlist, library
(counters + sorting + grid), « Profil » tab (theme, density, Notifications, sign out).

Theme (system/light/dark) and density (comfortable/dense) share the same components through
tokens that switch automatically (`src/theme/tokens.ts`).

The add button is a **floating action button (FAB)** on Home and the Watchlist.

### Friends (Phase 2 — done)

User Search by Username (RPC `search_profiles`), Friend Request / Accept / Decline, Friends list
with one-line passive Activity (« Regarde … »), honouring `activity_visible`. RLS tested end
to end (private, visible Friend, hidden Friend, visibility of pending requests).

### TMDB (Phase 2 — done)

Multi search (Movies + Series), Movie page, Series page with real Seasons/Episodes (names +
Air Dates in French) feeding the Cascade. Token in `EXPO_PUBLIC_TMDB_ACCESS_TOKEN`.

> ⚠️ `EXPO_PUBLIC_*` variables are inlined at build time: after editing `.env`, restart
> Metro with a cleared cache — `npx expo start --clear`.

### Daily Digest (Phase 2 — backend done)

- `push_tokens` table (per-user RLS) + client-side token registration
  (`src/features/notifications/`, a silent no-op outside a development build).
- Edge Function `daily-digest` (`supabase/functions/daily-digest/`): works out each user's
  releases of the day (Watchlist Movies releasing today + today's Episodes via TMDB
  `next/last_episode_to_air`) and sends one grouped Notification through Expo push.
  Protected by `x-cron-secret`.
- Scheduled by `pg_cron` every hour (`0 * * * *`): the function compares each user's local
  time with their `digest_time`, so a single daily run would only reach users whose chosen
  time matches it.
- Function **secrets** (`TMDB_ACCESS_TOKEN`, `CRON_SECRET`): in `supabase/functions/.env`
  (local, not committed — see `.env.example`). Without `TMDB_ACCESS_TOKEN`, the Daily Digest
  skips Episode detection but still works for Movies.
- **Receiving is tested on a development build** (remote push is inactive in Expo Go).

### Downloads to a NAS (done)

From a Movie or Series page, Watchline sends a Download Request to **Radarr** (Movies) or
**Sonarr** (Series, Seasons, Episodes). Quality, languages and indexers (c411…) stay
configured on the NAS: the app only says "download this Media".

- **Config**: « Profil » → NAS (`app/nas.tsx`). Address + API key for each service, tested
  before being saved; the Quality Profile and default folder are picked from the ones the NAS
  reports. Keys go to the keychain (`expo-secure-store`), never to the React Query cache
  (persisted in plain text) nor to Supabase. The config stays on the device.
- **Media page**: a « Télécharger » row (Movie / Series), an icon per Season and per
  Episode. A **long press** picks another Quality Profile for that download. The Download
  State (queued, downloading x %, on the NAS) refreshes while something is in progress.
- **Series**: TMDB → TVDB via `/tv/{id}/external_ids`; a new Series is added with nothing
  monitored, then only the requested Episodes are monitored and searched.
- **Network**: the NAS must be reachable from the phone (home Wi-Fi, Tailscale…). iOS only
  allows plain HTTP for an IP or a `.local` name; for a Tailscale name, switch to HTTPS
  (`tailscale serve`). Android isn't supported (plain HTTP is blocked by default).
- **Download Notification**: the Edge Function `nas-download-complete` receives the
  Radarr/Sonarr webhook ("On Import") and sends the Notification. A single address to paste into Radarr
  and Sonarr, shown on the NAS screen: it carries a personal token (`nas_webhook_tokens`
  table, created the first time the screen opens, replaceable with a button if it leaks), no
  header or secret to configure. Optional: without it, the app still tracks the state while
  it's open.
- **Trying it without a NAS**: `node scripts/fake-arr.mjs` simulates Radarr (:7878) and
  Sonarr (:8989), API key `test-key`. The flow is covered by `.maestro/nas-download.yaml`.

### Recommendations

Recommend a Media to Friends from its page (paper plane), with an optional message.
Everything lands in a single list (`app/recommendations.tsx`, opened from « Profil »),
filterable into received or sent.

- **Nudge**: at most 3 per Recommendation, 24 h apart. These limits, like the friendship
  check, are enforced by the Edge Function `recommend-media`, the only writer of
  Recommendations (`rules.ts` is shared with the app).
- **Discretion**: the sender never learns whether the Media was watched or whether the
  recipient answered Not for Me (« Pas pour moi ») (`recommendation_inbox` table, readable
  by the recipient only), and a Nudge after that answers the same while sending nothing. The
  sender sees « Ajouté » only if the recipient adds the Media from the Recommendation.

### Analytics (Phase 2 — done)

Everything goes through `src/lib/analytics.ts`: event names and their properties are typed
there, so renaming an event breaks the build instead of splitting a funnel in two.
`src/contexts/AnalyticsContext.tsx` wires the layer into the app lifecycle — consent,
identified account, screen views. Expo Router has no screen-tracking integration: we follow
`usePathname()` from the root layout, as the Expo docs recommend.

- **Key**: `EXPO_PUBLIC_POSTHOG_KEY` (+ `EXPO_PUBLIC_POSTHOG_HOST`, EU cloud by default).
  Without a key the layer is a **no-op** — and in dev it logs events to the console, enough
  to check the instrumentation without a PostHog project.
- **Opt-out**: the « Partager les statistiques d'usage » switch in « Profil » → Confidentialité,
  persisted in AsyncStorage. Nothing is sent before the stored consent has been read back at
  startup, so an opted-out user doesn't leak a launch event.
- **Dev builds**: events go to the same project, tagged `app_env=development` — filter on
  that in PostHog rather than dropping them, otherwise the instrumentation can't be checked
  anywhere.
- **Never sent**: e-mail, search text, Rating notes, Media names in plain text. A Media travels as
  `tmdb_id`, a search as its length + result count.
- **Events**: `signed_up` / `signed_in` / `signed_out`, `onboarding_completed`,
  `entry_added`, `entry_status_changed`, `entry_rated`, `entry_snooze_toggled`,
  `entry_removed`, `episode_marked` (`next` / `manual` / `cascade`), `episode_unmarked`,
  `media_opened`, `search_performed`, `friend_request_sent` / `_accepted`,
  `download_requested` / `download_failed`, `push_registration`, `setting_changed` — plus
  `$screen` and the app lifecycle captured by the SDK. Gestures on a Watch Entry carry a `source`
  property (`home`, `search`, `media_detail`, `watchlist`…): the same gesture can be compared
  by where it's offered.

### Rest of Phase 2 (external prerequisites)

- **Apple/Google auth**: needs a development build + native OAuth config.

## Configuration

The repo names no Supabase project: `.env` (not committed) decides which one the app talks
to, `.env.local` overrides it, and `scripts/use-local-backend.sh` writes the latter to point
at the local stack. Copy `.env.example` → `.env` and fill in both variables.

The schema is versioned in [`supabase/migrations/`](supabase/migrations). Everything about the
hosted projects (migrations, Edge Functions, secrets, EAS builds, e-mail confirmation) is in
[`docs/deployment.md`](docs/deployment.md).

## Run

```bash
npm install --legacy-peer-deps
npx expo start
```
Then `i` (iOS simulator), `a` (Android) or scan the QR code with Expo Go.

## Local development (disposable backend)

The schema and the function run locally, without ever touching the cloud project.

```bash
supabase start                      # Postgres + Auth + Storage + Edge runtime (Docker)
supabase db reset                   # replays every migration on an empty database
./scripts/use-local-backend.sh      # writes .env.local (takes precedence over .env)
npx expo start                      # the app talks to the local backend
```

`supabase db reset` is the schema's reproducibility test: it must pass without errors on an
empty database. What to know:

- **API grants** — Supabase no longer grants DML automatically on new objects in `public`.
  Without `0010_api_grants.sql`, the 6 tables come up cold without `SELECT` and every query
  fails with `42501`. The grants there match each table's RLS policies; `anon` gets none, on
  purpose.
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
- **Hosts** — the iOS simulator shares the machine's `localhost`. An Android emulator wants
  `10.0.2.2`, a physical device the LAN IP:
  `./scripts/use-local-backend.sh 192.168.1.20`.

Back to the cloud: delete `.env.local`.

## Checks

```bash
npx tsc --noEmit              # typecheck
npx expo export --platform ios --output-dir /tmp/wl-export   # sanity-check bundle
```
