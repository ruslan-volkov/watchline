# Deployment

There are two hosted Supabase projects, staging and production, and the repo names neither:
`<ref>` stands for the target project's ID. Everything goes through staging before
production. Migrations, Edge Functions and the web app ship through workflows; the rest is by
hand, so being on `master` doesn't mean being deployed.

## The deploy workflow

`.github/workflows/deploy-supabase.yml` runs on a merge to `master` that adds a migration or
changes an Edge Function (or `supabase/config.toml`). It ships staging, then waits: check the
change on staging, then approve the run's `production` environment. Each project gets its
migrations first, then its functions, which call database functions the migrations add.

- Migrations: staging is pushed after a dry run that must list exactly the files the merge
  added, production after one that must list exactly what staging took. Either job fails
  rather than push anything else.
- Functions: when any of them changed, every one is deployed (they all bundle `_shared/`),
  with JWT verification as `supabase/config.toml` sets it. First, every secret named in
  `supabase/functions/.env.example` must exist in the project, or the job fails before
  pushing anything. A run by hand (`gh workflow run deploy-supabase.yml`) deploys every
  function, which is how to catch a project up.
- A migration that reads Vault stops the workflow before staging. Set the secret in both
  projects' Vault, then `gh workflow run deploy-supabase.yml -f vault_ready=true`.
- A free project pauses after 7 days of low activity, and the staging job then fails: restore
  it and re-run the job.
- The token is a scoped one per environment (`gh secret set SUPABASE_ACCESS_TOKEN --env <env>`),
  limited to that project, with Project settings, API keys, API key secrets, Connection
  pooling and Edge function secrets at Read, and Database and Edge Functions at Read and write. Without
  Connection pooling, link records no IPv4 pooler and the push fails on the runner's missing
  IPv6.
- Set up once: the variable `SUPABASE_PROJECT_REF` in each environment (`staging`,
  `production`), and required reviewers on `production`. No database password: the CLI logs in with a temporary role it
  creates through the token, as it does after `supabase login` on a laptop.

## The web app on Vercel

`apps/web` is a static site on Vercel (ADR 0005), at Vercel subdomains for now: no custom
domain. `.github/workflows/deploy-web.yml` deploys it; Vercel's Git integration is off, so
nothing reaches Vercel any other way.
Vite bakes the Supabase URL and anon key into the bundle, so each job builds on the runner
(`vercel build`) against its own environment and uploads the result (`vercel deploy --prebuilt`).
A build on Vercel's side would not have the environment the job picked.

- Each pull request that touches the web (`apps/web`, `packages`, the dependencies) gets a
  preview built against staging. Its address is on the pull request, as a deployment to
  `staging`.
- A push to `master` deploys the staging site, then production once a person approves the
  `production` environment: the same approval, and the same check of staging, as the
  database.
- A run by hand (`gh workflow run deploy-web.yml`) deploys `master` to staging, then
  production after the approval, without waiting on any database run.

### Deploy order

The web never runs ahead of the database it calls. Each web job builds, then waits for a
Deploy Supabase run (`scripts/waitForDatabaseDeploy.ts`):

- When the push also starts Deploy Supabase (a migration, an Edge Function or
  `supabase/config.toml`), that push's own run.
- Otherwise, the latest Deploy Supabase run on `master`, whatever started it; a cancelled run
  doesn't count. A failed run therefore stops every later web deploy, not only its own, until a
  newer run ships or the failed one is re-run and goes green. That is the point: on 2026-12-19
  two runs failed on the Vault check, later web-only merges deployed anyway, and staging's web
  sent a header its functions didn't accept yet.

Against that run:

- staging waits for its `staging` job, and fails if that job failed;
- production waits for the whole run, and fails if any of it failed (a failed `staging` job
  only skips the database `production` job).

Both workflows wait for the `production` approval: approve them together. The web's
production job waits up to 2 hours for the database's; past that it fails, and re-running it
after the database shipped deploys it. A failed web job after a failed database job is
expected: fix the database, re-run it, then re-run the web job. To ship a web-only fix while the
database is still red, run Deploy web by hand, which waits for nothing.

### The Vercel projects

Two projects, one per Supabase project, so that each environment holds one project ID and
the staging site is a project's production domain, which Vercel's Deployment Protection
leaves public. Previews are preview deployments of the staging project, so they ask for a
Vercel login: that's the default protection, and fine for the developer.

To recreate them, once per project (`watchline-staging`, `watchline`):

1. Vercel → Add New → Project, without importing a repository, or `vercel project add
   <name>`.
2. Settings → General: Framework Preset Vite, Root Directory `apps/web`. The build command,
   output directory, the SPA rewrite and the security headers (the Content-Security-Policy
   among them) are in `apps/web/vercel.json`. That header's `connect-src` allows any
   `*.supabase.co`, since one file serves both projects; a `<meta>` policy in
   `apps/web/index.html`, filled in from `VITE_SUPABASE_URL` at build time, narrows it to
   the build's own project.
3. Settings → Git: no connected repository (disconnect it if one is). The workflow is the
   only way in.
4. No environment variables in Vercel: the workflow writes the Vite env from GitHub's.

The addresses are `https://watchline-app-staging.vercel.app` and `https://watchline-app.vercel.app`
(each project's Settings → Domains; the same value is `WEB_URL` in each GitHub environment).

### Secrets and variables

The workflow reads them from the GitHub environment of the job: `staging` for previews and
the staging site, `production` for production.

| Name                     | Kind     | Value                                                                                                                                                                                                                       |
| ------------------------ | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `VERCEL_TOKEN`           | secret   | A Vercel token (Account Settings → Tokens) scoped to the team that owns the projects. One token can serve both environments.                                                                                                |
| `VERCEL_ORG_ID`          | variable | The team's ID (Team Settings → General), or the user's ID for a personal account.                                                                                                                                           |
| `VERCEL_PROJECT_ID`      | variable | The environment's project ID (Project Settings → General).                                                                                                                                                                  |
| `VITE_SUPABASE_URL`      | variable | The environment's Supabase project URL, `https://<ref>.supabase.co`.                                                                                                                                                        |
| `VITE_SUPABASE_ANON_KEY` | variable | Its anon (publishable) key. It ships in the bundle, so it's a variable, not a secret.                                                                                                                                       |
| `VITE_POSTHOG_KEY`       | variable | PostHog's project key (Project settings → Project API key), the mobile app's project. It ships in the bundle. The job also writes `VITE_APP_ENV` from the environment's name, so previews and staging are tagged `staging`. |
| `WEB_URL`                | variable | The site's address, as above. The job checks it sends the Content-Security-Policy after each deploy.                                                                                                                        |

```bash
gh secret set VERCEL_TOKEN --env staging      # then --env production
gh variable set VERCEL_PROJECT_ID --env staging --body <id>
```

`staging` must accept deployments from every branch (Settings → Environments → staging →
Deployment branches: No restriction), or previews wait forever. `production` keeps its
required reviewers. Pull requests from forks and Dependabot get no environment secrets, so
they get no preview.

### Error Reports and source maps

The web reports its uncaught errors, unhandled rejections and the render errors the router
catches to PostHog as Error Reports (ADR 0030), in staging and production builds, not from
`vite dev`. Every report leaves through `before_send` in `apps/web/src/lib/posthogConfig.ts`,
which keeps only the allowlist and names the User or Guest only while the analytics checkbox
is on. With the checkbox off, PostHog still loads, for the reports, and sends no analytics.

Vite writes source maps next to the bundle. The staging and production jobs upload them to
PostHog with `PostHog/upload-source-maps` between `vercel build` and `vercel deploy --prebuilt`,
then delete every `.map` under `.vercel/output`, so the maps never reach the site.
Previews skip the upload but delete the maps too. The release is the commit built (`GITHUB_SHA`, which
`apps/web/vite.config.ts` bakes in as `VITE_RELEASE`), the action's default release version.

The action signs in with GitHub OIDC, so there is no PostHog secret in GitHub: the staging and
production jobs have `id-token: write`. The action and the `hog` version it installs are pinned,
with the Linux checksum, because what `hog` injects ships with the site. Set it up once:

1. Trust the repository in PostHog, from a machine with the `hog` CLI signed in to the project:
   `hog ci setup --scope error_tracking:write`, then approve the request.
2. Set `POSTHOG_PROJECT_ID`, PostHog's numeric project id (Project settings → General), as a
   repository variable: `gh variable set POSTHOG_PROJECT_ID --body <id>`. The host is
   `https://eu.posthog.com`, written in the workflow.

Without either, the staging deploy stops at _Upload source maps_.

A report whose stack stays minified means the upload didn't run for that build: check the
job's _Upload source maps_ step.

### Supabase URLs

Each Supabase project's Authentication → URL Configuration sets where the e-mails Supabase
sends (confirmation, password reset) may lead. Sign-in is by password and needs no redirect,
but the confirmation link leads back to the address the sign-up asked for: the confirm screen
of the build that signed up (`<scheme>://confirm`, from `apps/mobile/app.config.js`), or the
web app's `/confirm` page, which sign the User in from the link. Supabase sends the link to the
Site URL instead when that address isn't in the project's redirect URLs, so list every one.
The agent can't set these: a person sets them in the dashboard, once per project.

| Project    | Site URL                                   | Redirect URLs                                                                                                                                                                                     |
| ---------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Staging    | `https://watchline-app-staging.vercel.app` | `watchlinestaging://confirm`, `watchlinedev://confirm`, `https://watchline-app-staging.vercel.app/confirm`, `https://watchline-staging-*-ruslanvolkovs-projects.vercel.app/**` (the web previews) |
| Production | `https://watchline-app.vercel.app`         | `watchline://confirm`, `https://watchline-app.vercel.app/confirm`                                                                                                                                 |

`watchlinedev://confirm` is on staging for a dev build pointed at it. The local stack lists its own in
`supabase/config.toml` (`additional_redirect_urls`).

### The Catalogue's TMDB secret

The web reaches Media Search, Trending and Media details only through the `catalogue` Edge
Function, which reads the `TMDB_ACCESS_TOKEN` secret (ADR 0005). Without it, the function
answers from its fixtures. Check it's set in both projects (`supabase secrets list
--project-ref <ref>`); if not, set it as in [Edge Functions](#edge-functions).

## Migrations by hand

Only when the workflow can't (it never links your machine to a project):

```bash
supabase link --project-ref <ref>
supabase db push --dry-run   # must list exactly the new files
supabase db push
supabase migration list      # every migration under Local and Remote
```

- After the push, the CLI may print `Warning: failed to cache migrations catalog`
  (certificate `pgdelta-target-ca.crt` not found). That's its local cache, not the
  migration: `supabase migration list` is what counts.
- The CLI stays linked to the last project: link back to staging after a production push,
  so the next `db push` doesn't go straight there.

## Edge Functions

The workflow deploys them, but never sets their secrets: their values aren't in the repo.
Set each one by name, once per project, and again whenever `supabase/functions/.env.example`
gains one (the workflow stops until it exists):

```bash
supabase secrets set --project-ref <ref> "TMDB_ACCESS_TOKEN=<value>"
```

Don't push the local `supabase/functions/.env` with `--env-file`: it would overwrite the
project's `CRON_SECRET` with the local one, which no longer matches the project's Vault
(Scheduled digest below). That is how staging's broke on 2026-12-02. Each project's
`CRON_SECRET` is the value in its own Vault.

Every function reports an unexpected failure to PostHog as an Error Report
(`_shared/errorReport.ts`, ADR 0030), with two secrets per project:

- `APP_ENV`: `staging` in staging, `production` in production. Each report carries it as
  `app_env`, so the two projects' reports stay apart in the one PostHog project.
- `POSTHOG_KEY`: PostHog's public `phc_` project key (Project settings → Project API key), the
  same one the apps send with. Without it, as when served locally, nothing is sent.

```bash
supabase secrets set --project-ref <ref> "APP_ENV=staging" "POSTHOG_KEY=phc_…"
```

A report names the caller only when their app sends `x-analytics-consent: yes`, which both
apps send on every function call when the person shares usage statistics. The scheduled runs
(`daily-digest`, `sync-media`'s `{ cadence }` runs) report their job counters and no user.

By hand, only when the workflow can't, after the migrations:

```bash
supabase functions deploy --use-api --project-ref <ref>
```

Push the migrations first, because the functions call database
functions they add (`push_recipients`, `forget_push_tokens`, `apply_media_snapshot`,
`record_media_sync_failure`, `due_media`). Since `0023` the app can't write `media` itself, so adding a title
fails until `sync-media` is deployed: deploy it right after pushing `0023`. Likewise, deploy
`sync-media` right after pushing `0024`: until then the old function applies Series snapshots
without Seasons, which empties their Episode lists until the next sync. Deploy `sync-media`
right after pushing `0027` too: the scheduled jobs post `{ cadence }`, which the old function
rejects, and it would keep JWT verification on.

`nas-download-complete` skips JWT verification: Radarr and Sonarr don't send one, and the
webhook address carries a personal token instead (`nas_webhook_tokens` table).
`daily-digest` and `sync-media` skip it too: `pg_cron` has no session, and the `x-cron-secret`
header is its gate. `sync-media` checks a signed-in user's token itself for every other call.
`catalogue` skips it as well: it serves Media Search, Trending and Media details to the web
with no session, and a browser's CORS preflight carries no token. It reads the same
`TMDB_ACCESS_TOKEN` secret as `sync-media`, so the token never ships in the web bundle.
All four are set with `verify_jwt = false` in `supabase/config.toml`, which every deploy
applies.

Every Edge Function the web calls must be wrapped in `withCors`
(`supabase/functions/_shared/cors.ts`) and skip JWT verification. The browser sends a CORS
preflight first, with no token: the hosted gateway refuses it when JWT verification is on, and
passes it to the function otherwise, so the function has to answer it. The local gateway
answers preflights itself, so no local test or Playwright journey can catch a missing one
(#184). After deploying the functions, each job of Deploy Supabase sends that preflight to
every function the web calls, from the environment's `WEB_URL`, and fails if the browser would
block it. Add a function to the list in that step when the web starts calling it, and a header
when the web starts sending one (as `x-analytics-consent`, on every request).

## Scheduled digest

`0018_digest_schedule.sql` declares the `pg_cron` job, which reads two values from Vault at
call time. Set them once per project, in the SQL editor:

```sql
select vault.create_secret('<project base URL>', 'project_url');
select vault.create_secret('<CRON_SECRET of the deployed function>', 'digest_cron_secret');
```

Without them, the job fails when it fires, and the reason shows up in
`cron.job_run_details`.

`digest_cron_secret` must equal the functions' `CRON_SECRET`. When they differ, every
scheduled `daily-digest` and `sync-media` run gets a `401` while `cron.job_run_details` still
reports success, as staging did on 2026-12-09. Compare them by SHA-256 hash, without printing
either secret, with `SUPABASE_ACCESS_TOKEN=… npx tsx scripts/compareCronSecret.ts hosted
<project-ref> <staging|production>` (the database side goes through the Management API's query
endpoint), or against the local stack and `supabase/functions/.env` with `npx tsx
scripts/compareCronSecret.ts local`. A mismatch exits 1 with an `::error::` line naming the
fix: copy the Vault value into `CRON_SECRET` with `supabase secrets set`, then run the check
again.

Deploy Supabase runs the hosted check first in each job, on every run, and fails before
anything ships when the two differ or either is missing. Its database side uses the token's
Database permission, which the push already needs.

The digest reads Air Dates and Release Dates from the copy of the Catalogue, not from TMDB,
so it needs no `TMDB_ACCESS_TOKEN`, but it relies on the scheduled sync below keeping the copy
fresh. It stays hourly, at each user's local digest time: a digest due before the nightly sync
at 02:00 UTC (for example 01:00–02:59 in Paris in winter) reads the previous night's copy.

## Scheduled Catalogue sync

`0027_scheduled_sync.sql` adds two more `pg_cron` jobs that post to `sync-media`:
`watchline-sync-nightly` (`0 2 * * *`, UTC) and `watchline-sync-weekly` (`0 3 * * 1`). They read
the same two Vault secrets as the digest, so a project that already runs the digest needs
nothing new; check both secrets exist before pushing `0027`. `sync-media` compares the header
with its `CRON_SECRET` and refuses scheduled runs when that secret isn't set. Each run's
summary (`{ cadence, due, refreshed, failed }`) is in `net._http_response` and the function's
logs.

## Back-filling the Catalogue copy in English

`0045_media_copy_in_english.sql` adds the English beside the French in the Catalogue copy
(ADR 0012). The English comes only from TMDB, so the copies written before it are filled by a
re-sync, and that needs no one: the nightly run (02:00 UTC) refreshes every tracked copy with no
English (`0046`), those first, and any other copy is refreshed the next time someone opens its
details. A run cut short by the function's time limit leaves the rest to the next night.

One reason not to wait for the night: `0045` marks each copy with no English as never synced,
and until a Series' copy is refreshed, Completed by hand and Marking a whole Season refuse it
(`not_synced`). After the deploy, start one run by hand in each project's SQL editor, with the
same Vault secrets the schedule reads:

```sql
select net.http_post(
  url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url')
         || '/functions/v1/sync-media',
  headers := jsonb_build_object(
    'Content-Type', 'application/json',
    'x-cron-secret',
    (select decrypted_secret from vault.decrypted_secrets where name = 'digest_cron_secret')),
  body := '{"cadence": "nightly"}'::jsonb,
  timeout_milliseconds := 150000);
```

Its summary (`{ cadence, due, refreshed, failed }`) is in `net._http_response` and the
function's logs. To see what is left, the tracked copies with no English:

```sql
select count(*) from public.media m
 where m.title_en is null
   and exists (select 1 from public.watch_entries w where w.media_id = m.id);
```

## Guest cleanup

`0043_delete_inactive_guests.sql` adds `watchline-delete-inactive-guests` (`30 4 * * *`, UTC),
which deletes every Guest inactive for 30 days, with their Watch Entries and Marks (ADR 0007).
It runs `private.delete_inactive_guests()` in SQL, so it needs no Vault secret and no Edge
Function: pushing `0043` turns it on in each project, staging first. Whether each run
succeeded is in `cron.job_run_details`.

## Daily database event

`0059_database_daily.sql` adds `watchline-database-daily` (`59 23 * * *`, UTC), which sends
PostHog one `database_daily` event a day: storage and database size in bytes, total Users and
Guests, the day's new ones, the Guests who became Users that day, and `app_env`. Its absence is
the heartbeat alert's signal, so a missing secret below shows up as a missing event.

It reads two Vault secrets of its own. Set them once per project, in the SQL editor, before
pushing `0059`:

```sql
select vault.create_secret('<PostHog project API key>', 'posthog_project_key');
select vault.create_secret('<staging or production>', 'app_env');
```

The key is the same project key the apps ship (`EXPO_PUBLIC_POSTHOG_KEY`, `VITE_POSTHOG_KEY`):
staging and production share one PostHog project, kept apart by `app_env`. When either secret is
missing the job sends nothing, so the local stack, whose `seed.sql` sets neither, never does.

`0059` mentions `vault.`, so Deploy Supabase stops before staging when it merges. Once both
secrets are set in both projects, run it by hand:

```sh
gh workflow run deploy-supabase.yml -f vault_ready=true
```

To check a project by hand, `select private.database_daily_properties();` shows what would be
sent, and `select private.send_database_daily();` sends it now, returning `false` when a
secret is missing. pg_net's answer is in `net._http_response`.

## Scheduled job failures

`0060_scheduled_job_failures.sql` adds `watchline-scheduled-job-failures` (`5 * * * *`, UTC).
Each run sends PostHog one `scheduled_job_failed` event per job that failed in the previous
clock hour, with `job_name`, `failures` (the count) and `app_env`. A failure is a non-2xx,
timed-out or unreachable answer to a job's Edge Function request, or a `failed` row in
`cron.job_run_details`. pg_net keeps answers for 6 hours, so the hourly run catches each one.

The jobs that call Edge Functions (`watchline-daily-digest`, `watchline-sync-nightly`,
`watchline-sync-weekly`) now go through `private.call_edge_function()`. It records each request
id against the job name in `private.scheduled_requests`. A new job that calls an Edge Function
must use it too, or its failed answers go unreported.

It sends through `private.send_posthog_event()`, which `0059`'s daily event now uses too: it reads the
`posthog_project_key` and `app_env` secrets and sends nothing without them.
`0060` mentions `vault.`, so once it merges, run Deploy Supabase by hand with
`-f vault_ready=true`, as for `0059`. To check a project by hand, run
`select * from private.scheduled_job_failures();`.

## EAS environments

Run every `eas` command from `apps/mobile`, where `eas.json` and the app config live.

Before a `preview` or `production` build, run `npm run test:e2e` on an up-to-date `master`, and
build only on a green run: pull requests go ready without the full suite (ADR 0035), so this
run is where a break between them shows up. Open an issue for a failing flow and fix it
forward before building.

An EAS build doesn't read `.env`: its `EXPO_PUBLIC_*` values come from EAS environments, and
`apps/mobile/eas.json` maps each profile to its own (`development`, `preview`, `production`). Switching
environment is therefore a build change, not a file change.

`production` points at the production project and `preview` at staging. `development` is
empty on purpose: those profiles load JS from Metro, which reads `.env` locally. Inspect with
`eas env:list --environment <env>`.

Each non-production profile also sets `APP_VARIANT` (`apps/mobile/app.config.js`), which gives its build its
own name and bundle ID, so it installs next to the TestFlight app instead of replacing it:
`development` builds "Watchline Dev" (`com.rvolkov.watchline.dev`) and `preview` builds
"Watchline Staging" (`com.rvolkov.watchline.staging`). The first preview build for a new
bundle ID has to run in an interactive terminal: EAS registers the ID with Apple and creates
its ad hoc profile there.

`APP_VARIANT` also sets the `app_env` every analytics event carries, read through
`extra.appVariant` in the app config: `development` builds report `development`, `preview`
builds report `staging`, and production builds, which set no variant, report `production`. A
Metro run reports `development` whatever its variant.

`EXPO_PUBLIC_POSTHOG_KEY` (PostHog's project key, the same value as production's) is set in
the `production` and `preview` environments. Preview got it in the same change that made
preview builds report `staging`, never before, so staging never counted as production (#326):

```sh
eas env:create --environment preview --name EXPO_PUBLIC_POSTHOG_KEY --value <phc_ key> --visibility plaintext
```

Without the key a build sends nothing, as the e2e build does. A new key or `app_env` reaches
Users only with a new build: the app has no EAS Update.

> ⚠️ `eas env:pull` writes to `apps/mobile/.env.local` by default, the file
> `apps/mobile/scripts/use-local-backend.sh` uses to point at the local stack. Always pass `--path`,
> otherwise your local dev silently goes back to production.

### Source maps and native symbols

Preview and production builds upload their Hermes source maps and native symbols (iOS dSYMs,
Android R8 mappings and `.so` symbols) to PostHog, so JavaScript Error Reports and native crashes
show readable stacks. The upload runs during the EAS build, through the
`posthog-react-native/expo` config plugin and PostHog's `hog` CLI, which
`apps/mobile/scripts/install-hog.sh` installs on the EAS worker (the `eas-build-post-install`
hook). Set these in both the `preview` and the `production` environment:

| Variable               | Visibility | Value                                                                                                         |
| ---------------------- | ---------- | ------------------------------------------------------------------------------------------------------------- |
| `HOG_PERSONAL_API_KEY` | secret     | A PostHog personal API key with only the `error_tracking:write` scope (Account settings → Personal API keys). |
| `HOG_PROJECT_ID`       | plaintext  | PostHog's numeric project id (Project settings → General), the same project for both environments.            |
| `HOG_HOST`             | plaintext  | `https://eu.posthog.com`                                                                                      |

```sh
eas env:create --environment preview --name HOG_PERSONAL_API_KEY --value <phx_ key> --visibility secret
eas env:create --environment preview --name HOG_PROJECT_ID --value <project id> --visibility plaintext
eas env:create --environment preview --name HOG_HOST --value https://eu.posthog.com --visibility plaintext
```

Repeat with `--environment production`. Leave the `development` environment without them: the
app config adds the upload plugin only when `HOG_PERSONAL_API_KEY` is set, because its upload steps
fail a build that has no `hog` or no key. A development build and the e2e build therefore build as
before, and upload nothing. A build with the key but without `HOG_PROJECT_ID` fails at the upload.

Native crash capture comes from `@posthog/react-native-plugin`, a native module: the first build
after it was added needs Xcode 26.3 or later, and a development build needs a new dev client
(`eas build --profile development`). Native crashes are dropped for people who turned off usage
statistics (ADR 0030).

## E-mail confirmation

By default, Supabase requires e-mail confirmation at sign-up (no immediate session). For
smooth personal use, turn it off:
**Supabase Dashboard → Authentication → Sign In / Providers → Email → uncheck "Confirm email".**
Without that, after signing up you open the link in the e-mail on the phone that signed up,
which opens the app and signs you in ([Supabase URLs](#supabase-urls) lists the redirect URLs
it needs).

When "Confirm email" is on, a Guest signing up (ADR 0007) gets GoTrue's **Change Email
Address** e-mail, not the sign-up one: their e-mail is attached to the account they already
have. Its default text reads "Confirm Change of Email". Paste `supabase/templates/email_change.html`
and the subject from `supabase/config.toml` (`[auth.email.template.email_change]`) into
**Authentication → Emails → Change Email Address**, in each project. The local stack reads
the file itself.
