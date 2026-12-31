# Deployment

There are two hosted Supabase projects, staging and production, and the repo names neither:
`<ref>` stands for the target project's ID. Everything goes through staging before
production. Migrations, Edge Functions and the web app ship through workflows; the rest is by
hand, so being on `master` doesn't mean being deployed.

## The deploy workflow

`.github/workflows/deploy-supabase.yml` runs on a merge to `master` that adds a migration or
changes an Edge Function (or `supabase/config.toml`). It ships staging, then waits: check the
change on staging, and its Error Reports ([Before approving production](#before-approving-production)),
then approve the run's `production` environment. Each project gets its
migrations first, then its functions, which call database functions the migrations add.

- Each job compares with the last commit that shipped to its own project, found in this
  workflow's earlier jobs (`scripts/planDatabaseDeploy.ts`), not with the previous merge:
  GitHub cancels a run that waits behind another when a newer one arrives, and production can
  be refused after staging ships. The _Plan the deploy_ step prints the commit it compared with.
- Migrations: each project is pushed after a dry run that must list exactly the files added
  since then. The job fails rather than push anything else. With no earlier deploy to compare
  with, or on staging in a run by hand, it pushes every pending migration.
- Functions: when any of them changed since the last functions deploy, or that deploy failed or
  can't be found, every one is deployed (they all bundle `_shared/`),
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

`apps/web` is a static site on Vercel (ADR 0005): production at `https://ostensibly.app`,
staging at a Vercel subdomain. `.github/workflows/deploy-web.yml` deploys it; Vercel's Git integration is off, so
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

The addresses are `https://watchline-app-staging.vercel.app` and `https://ostensibly.app` (each
project's Settings → Domains; the same value is `WEB_URL` in each GitHub environment). In the
production project, `www.ostensibly.app` and the old `watchline-app.vercel.app` redirect to
`ostensibly.app` (308). The domain's DNS zone stays at OVHcloud, because it also holds the e-mail
records ([E-mail confirmation](#e-mail-confirmation)): only the `A` record of `ostensibly.app` and
the `CNAME` of `www` point to Vercel, with the values Vercel shows. An `AAAA` record on either
would send some visitors elsewhere.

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
| Production | `https://ostensibly.app`                   | `watchline://confirm`, `https://ostensibly.app/confirm`, `https://watchline-app.vercel.app/confirm` (links already sent)                                                                          |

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

Delete Account also erases the person and their events from PostHog (0063), with two more
secrets per project:

- `POSTHOG_PERSONAL_API_KEY`: a personal API key (`phx_…`, PostHog → Settings → Personal API
  keys), scoped to the Watchline project with `person:write` only. It calls PostHog's private
  API host, `https://eu.posthog.com`, not the ingestion host the apps send to.
- `POSTHOG_PROJECT_ID`: PostHog's numeric project id (Project settings → General), the same
  value as the repository variable of the same name.

```bash
supabase secrets set --project-ref <ref> "POSTHOG_PERSONAL_API_KEY=phx_…" "POSTHOG_PROJECT_ID=<id>"
```

`delete-account` queues the User's id in `private.analytics_erasures` before deleting the User,
and asks PostHog once after answering. The `watchline-erase-analytics` job (`20 * * * *`)
posts to `erase-analytics`, which retries every queued erasure and removes a row once PostHog
accepts it. When PostHog rejects a batch over the ids in it (400 or 422), the run sends them
one by one, at most 100 and for at most a minute: accepted ones leave the queue, rejected ones
stay, are kept out of later batches (`last_rejected_at`) and are retried last, and the run still
fails. Without either secret, accounts are still deleted, the erasures stay queued and
each hourly run fails, so the `scheduled_job_failed` alert says so. It reads the same two
Vault secrets as the digest.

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
`delete-account` skips it because the web calls it; it checks the signed-in user's token itself.
`erase-analytics` and `erase-inactive-users` skip it for pg_cron, with the `x-cron-secret` gate.
All of them are set with `verify_jwt = false` in `supabase/config.toml`, which every deploy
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

Since `0066`, it also queues each deleted Guest in `private.analytics_erasures`, so the
`watchline-erase-analytics` job erases them from PostHog as it does after a Delete Account.

## Inactive accounts

`0067_erase_inactive_users.sql` adds `watchline-erase-inactive-users` (`15 5 * * *`, UTC), which
posts to `erase-inactive-users` through `private.call_edge_function()`, with the same two Vault
secrets as the digest. Each run, at most 20 of each:

- erases each User whose warning has run out and who hasn't come back since, as Delete Account
  does: avatar files, then the PostHog erasure queued in `private.analytics_erasures`, then the
  User (ADR 0013);
- emails each User inactive for 3 years less 30 days a warning, in their Language, naming the day
  their account will be erased, and records it in `private.inactivity_warnings` only once
  Scaleway accepted the email. No recorded warning, no erasure.

Activity is the Guest cleanup's (ADR 0007): a sign-in, a session refresh or a write to a Watch
Entry. A warned User's activity is copied into the warning each run, since signing out deletes
the session that recorded a visit; a visit and a sign-out between two runs still leave nothing,
so the email asks the User to sign in again, which the sign-in keeps. A run where one User failed still handles the
others, then answers 500, so the `scheduled_job_failed` alert says so.

Supabase Auth sends its e-mails with its own SMTP settings ([E-mail confirmation](#e-mail-confirmation)),
so this function sends through Scaleway's API with a key of its own. Per project:

1. In Scaleway's IAM, an application (`erase-inactive-users-staging`,
   `erase-inactive-users-production`) with a policy that allows only
   `TransactionalEmailEmailApiCreate`, scoped to the Scaleway project that holds the
   `ostensibly.app` domain, and an API key. Like the SMTP key, it lasts a year at most: when it
   expires, warnings fail, every run fails, and nobody is erased.
2. The function secrets:

```bash
supabase secrets set --project-ref <ref> "SCALEWAY_EMAIL_SECRET_KEY=<secret key>" \
  "SCALEWAY_PROJECT_ID=<Scaleway project id>" "INACTIVITY_WARNING_RECIPIENTS=<see below>"
```

`INACTIVITY_WARNING_RECIPIENTS` says who may be warned, and so erased: `everyone` in production.
On staging, a comma-separated list of the maintainer's own addresses, so staging never emails or
erases anyone else. To try it there, back-date one of those accounts in the SQL editor (its
`auth.users.last_sign_in_at` and `created_at`, and its sessions) to more than 3 years ago, run
the job's command by hand, and check the email; then set `erase_on` in
`private.inactivity_warnings` to today and run it again.

To see who the next run would warn, as service_role: `select * from
public.inactive_users_to_warn(20);`, and who it would erase: `select * from
public.inactive_users_due_erasure(20);`.

## Daily database event

`0059_database_daily.sql` adds `watchline-database-daily` (`59 23 * * *`, UTC), which sends
PostHog one `database_daily` event a day: storage and database size in bytes, total Users and
Guests, the day's new ones, the Guests who became Users that day, the number of unhandled
Feedback (added by `0062`, a count only), and `app_env`. Its absence is the heartbeat alert's
signal, so a missing secret below shows up as a missing event.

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

## Feedback

`0061_feedback.sql` stores Feedback in `private.feedback`, which only the maintainer reads, in
the SQL editor. It adds `watchline-delete-old-feedback` (`45 4 * * *`, UTC), which deletes
Feedback sent more than 12 months ago. It runs in SQL, so it needs no Vault secret: pushing
`0061` turns it on. How to read, handle and delete Feedback, and when to add a CAPTCHA, is in
[`docs/feedback.md`](feedback.md).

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
`development` builds "Ostensibly Dev" (`com.rvolkov.watchline.dev`) and `preview` builds
"Ostensibly Staging" (`com.rvolkov.watchline.staging`). The first preview build for a new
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

## Age Check in the stores

The mobile app's Age Check (`apps/mobile/src/features/age/`) uses `expo-age-range`: Apple's Declared Age Range on iOS and Google's Play Age Signals on Android. The code and the entitlement are in the repo; these steps are done by hand, once, and before the first build that ships it.

**Apple**

1. In Certificates, Identifiers & Profiles, open each identifier (`com.rvolkov.watchline`, `.staging`, `.dev`) and turn on **Declared Age Range**. `app.json` already asks for the `com.apple.developer.declared-age-range` entitlement; EAS's managed credentials usually turn the capability on at the next build, so check it is on rather than assuming it.
2. Make a new native build (`eas build --profile preview --platform ios`), with the released Xcode 26.2 or later: an app built with an older SDK crashes in the eligibility call on iOS 26.2 (ADR 0040). `eas.json` sets no image, so EAS picks the one for the Expo SDK (Xcode 27.1 for SDK 58); the build's "Spin up build environment" log names it. If EAS says the profile lacks the entitlement, run `eas credentials` and regenerate the provisioning profile.
3. In App Store Connect, under Users and Access, Sandbox, create a sandbox Apple Account, and sign in with it on an iPhone on iOS 26.2 or later (Settings, Developer, Sandbox Apple Account).
4. Using the Age Assurance settings of that sandbox account ("Testing Age Assurance in Sandbox" in Apple's docs), check: a region with no law (nothing shown), Texas at 16 or older (shown once, then never), Texas under 16 (the refusal, with Delete my account when signed in), and declining to share (the "age needed" screen, then Try again).
5. Before release, open the real build on an iPhone and check that it gets past launch, on iOS 26.2 if one can be found. A crash there can't be caught from JavaScript. Another crash in the same call is described in https://developer.apple.com/forums/thread/837459, with no iOS version confirmed.

**Google Play**

1. In Play Console, open the app's **Age signals** page and accept the Play Age Signals terms.
2. On its **Custom age ranges** tab, enter one minimum age: 16. Play then answers "under 16" or "16 and over" instead of its default bands. It can only be changed once a year.
3. In **App content**, Data safety: nothing new to declare (`docs/store-declarations.md`, Age).
4. Make a new native build (`eas build --profile preview --platform android`) and install it through an internal testing track: Play Age Signals answers only apps installed from Play.
5. On a debug build, `setFakeAgeSignals` from `expo-age-range` fakes each answer (`SHARED` under 16, `SHARED` 18+, `NOT_SHARED`, `VERIFICATION_REQUIRED`, an `errorCode`). Never leave a call to it in released code: it throws outside a debuggable build.

The e2e build sets `EXPO_PUBLIC_AGE_CHECK=off` (`apps/mobile/scripts/e2e-ios.sh`), which only a `development` variant obeys, so Maestro never meets the prompt.

## E-mail confirmation

After signing up, a person opens the link in the e-mail on the device that signed up, which
opens the app or the web app and signs them in ([Supabase URLs](#supabase-urls) lists the
redirect URLs it needs). A person sets this up in each project's dashboard, in this order.

**1. The sender.** Scaleway Transactional Email sends the e-mails, from `ostensibly.app`. Its
DNS records are at OVHcloud, beside those of the `contact@ostensibly.app` mailbox: keep one SPF
record naming both, and leave the MX records to OVHcloud. In Scaleway's IAM, each project has an
application of its own (`supabase-staging`, `supabase-production`) with a policy that allows
`TransactionalEmailEmailSmtpCreate` only, and an API key. A key lasts a year at most, and
sign-up e-mails stop when it expires. In **Authentication → Emails → SMTP Settings**:

| Field        | Value                                                 |
| ------------ | ----------------------------------------------------- |
| Sender email | `noreply@ostensibly.app`                              |
| Sender name  | `Ostensibly`                                          |
| Host         | `smtp.tem.scaleway.com`                               |
| Port         | `465`                                                 |
| Username     | the one in the Scaleway domain's _SMTP configuration_ |
| Password     | the API key's secret key                              |

**2. The text.** Paste `supabase/templates/confirm_email.html`, and the subject from
`supabase/config.toml`, into two templates of **Authentication → Emails**: **Confirm sign up**,
and **Change email address**, which a Guest signing up gets because their e-mail is attached to
the account they already have (ADR 0007). The logo is `email-logo.png` on the web app at the
project's Site URL, so deploy the web app first. The local stack reads the file itself.

**3. The switch.** **Authentication → Sign In / Providers → Email → "Confirm email"**. While it's
off, accounts are confirmed at once and no e-mail is sent.

## Observability

PostHog is the hub and Grafana watches the database (ADR 0033). Everything below is set by
hand in the two tools; this section is what to rebuild them from, and what to renew. The
repo keeps only Grafana's dashboard and alert rules, in `supabase/grafana/`. Every alert emails
the account address, and only production alerts: staging is watched by looking.

Already covered by the tools' own emails, with nothing to set: Supabase's quota exceeded, pause
warning and paused; PostHog's 80% and 100% of its free allowance and data pipeline failures;
Vercel's failed deploys. Egress, MAU and Edge Function invocations have no usage API, so they're
known only once exceeded.

### Secrets per surface

| Surface                   | Names                                                                                                                                                         | Where they're set                                                                                                                                                |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| EAS                       | `EXPO_PUBLIC_POSTHOG_KEY`, `HOG_PERSONAL_API_KEY`, `HOG_PROJECT_ID`, `HOG_HOST`                                                                               | [EAS environments](#eas-environments) and [Source maps and native symbols](#source-maps-and-native-symbols), in `preview` and `production`                       |
| GitHub                    | `SUPABASE_ACCESS_TOKEN`, `SUPABASE_PROJECT_REF`, `VERCEL_*`, `VITE_*`, `WEB_URL` per environment; `POSTHOG_PROJECT_ID` for the repository                     | [The deploy workflow](#the-deploy-workflow), [Secrets and variables](#secrets-and-variables) and [Error Reports and source maps](#error-reports-and-source-maps) |
| Supabase function secrets | `TMDB_ACCESS_TOKEN`, `CRON_SECRET`, `APP_ENV`, `POSTHOG_KEY`, `POSTHOG_PERSONAL_API_KEY`, `POSTHOG_PROJECT_ID`, `SCALEWAY_*`, `INACTIVITY_WARNING_RECIPIENTS` | [Edge Functions](#edge-functions), per project; `supabase/functions/.env.example` lists them                                                                     |
| Supabase Vault            | `project_url`, `digest_cron_secret`, `posthog_project_key`, `app_env`                                                                                         | [Scheduled digest](#scheduled-digest) and [Daily database event](#daily-database-event), per project                                                             |
| GitHub, nightly backup    | `SUPABASE_*`, `R2_*` and `BACKUP_PUBLIC_KEY` in `production-backup`                                                                                           | [Backups](backups.md)                                                                                                                                            |
| Grafana scrape jobs       | One Supabase access token per project                                                                                                                         | [Scrape tokens](#scrape-tokens)                                                                                                                                  |

### PostHog project settings

One PostHog project (EU) holds staging and production, kept apart by `app_env`.

- Project settings → **Discard client IP data**: on (ADR 0030).
- Project settings → **Timezone**: Europe/Paris. The Weekly Report's week and the daily alerts'
  days are Paris days.

### Error Report alerts

One email per Error Report issue created or reopened in production, through a Workflow, because
an issue notification can't send email itself.

1. **Workflow** (Workflows → New workflow): a **Webhook** trigger → **Email** → **Exit**.
   - To: the account address, typed out. From: PostHog's test sender.
   - Subject: `New Error Report issue in production`. Put the issue's name and link in it if the
     trigger's fields offer them; otherwise the body links to
     `https://eu.posthog.com/project/<project id>/error_tracking`.
   - Copy the trigger's webhook URL.
2. **Notifications** (Error tracking → Configuration → Alerting), two of them, both
   **HTTP Webhook** to that URL, POST, filtered to `app_env` = `production`:
   - _Issue created_, with this body:

     ```json
     {
       "distinct_id": "watchline-error-alerts",
       "event": "$error_tracking_issue_created",
       "properties": "{event.properties}"
     }
     ```
   - _Issue reopened_, with the same body and `"event": "$error_tracking_issue_reopened"`.

   The default body fails; this one was tested in #308.

A bug first seen on staging opens its issue there, so production won't alert for it: see
[Before approving production](#before-approving-production).

### PostHog alerts

Four alerts, each on a Trends insight filtered to `app_env` = `production` and emailed to the
account address. The first three have a **Day** interval and are checked daily; Report sent has
an **Hour** interval, is checked hourly with **Check ongoing interval** on, and is set up as
`docs/reports.md` says. That's 4 of the free plan's 5.

| Alert                  | Insight                                                   | Fires when                                                  |
| ---------------------- | --------------------------------------------------------- | ----------------------------------------------------------- |
| Scheduled job failed   | `scheduled_job_failed`, Total count                       | the last complete day's count is above 0                    |
| Daily database missing | `database_daily`, Total count                             | the last complete day's count is below 1                    |
| Storage above 800 MB   | `database_daily`, Maximum of the property `storage_bytes` | the last complete day's value is above `838860800` (800 MB) |
| Report sent            | `report_sent`, Total count                                | the current hour's count is above 0                         |

The daily database event leaves at 23:59 UTC, which is 00:59 or 01:59 in Paris, so each Paris day
holds exactly one: a day without one means more than 24 hours, and at most about 26, without
the event. That makes it the heartbeat for the jobs and for a paused project.

Leave **Check ongoing interval** off on the daily three, so each check reads yesterday. Check
once, in Billing or the alerts list, whether the two Error Report notifications count toward
the 5 alerts.

### Weekly Report

A dashboard named **Weekly Report**, filtered to `app_env` = `production`, with one subscription
(Dashboard → Subscribe → Email): the account address, weekly, Monday 08:00 (Europe/Paris, the
project's timezone). The AI summary stays off. It covers the previous Monday to Sunday.

Each insight below is an SQL insight; they carry their own production filter, since a
dashboard's filter doesn't reach SQL. `toStartOfWeek(now(), 1)` is this Monday 00:00 in Paris,
so last week runs from 7 days before it until it.

**Errors: occurrences against the previous week**

```sql
select
  countIf(timestamp >= toStartOfWeek(now(), 1) - interval 7 day) as last_week,
  countIf(timestamp < toStartOfWeek(now(), 1) - interval 7 day) as week_before
from events
where event = '$exception'
  and properties.app_env = 'production'
  and timestamp >= toStartOfWeek(now(), 1) - interval 14 day
  and timestamp < toStartOfWeek(now(), 1)
```

**Errors: top 5 issues.** An issue first seen during the week is new; any other is recurring.
The surface is Edge Functions when the report names a function, Web for `posthog-js`, and Mobile
otherwise.

```sql
select
  i.name as issue,
  if(i.created_at >= toStartOfWeek(now(), 1) - interval 7 day, 'new', 'recurring') as status,
  arrayStringConcat(groupUniqArray(multiIf(
    e.properties.function_name is not null, 'Edge Functions',
    e.properties.$lib = 'web', 'Web',
    'Mobile')), ', ') as surfaces,
  count() as occurrences
from events e
join system.error_tracking_issues i on i.id = e.issue_id
where e.event = '$exception'
  and e.properties.app_env = 'production'
  and e.timestamp >= toStartOfWeek(now(), 1) - interval 7 day
  and e.timestamp < toStartOfWeek(now(), 1)
group by i.id, i.name, i.created_at
order by occurrences desc
limit 5
```

**Limits: storage (of 1 GB) and database size (of 500 MB).** The latest value, the percentage
used and the change since the week before's last value.

```sql
select
  round(argMaxIf(toFloat(properties.storage_bytes), timestamp,
    timestamp >= toStartOfWeek(now(), 1) - interval 7 day) / 1048576, 1) as storage_mb,
  round(100 * storage_mb / 1024, 1) as storage_percent,
  round(storage_mb - argMaxIf(toFloat(properties.storage_bytes), timestamp,
    timestamp < toStartOfWeek(now(), 1) - interval 7 day) / 1048576, 1) as storage_change_mb,
  round(argMaxIf(toFloat(properties.database_bytes), timestamp,
    timestamp >= toStartOfWeek(now(), 1) - interval 7 day) / 1048576, 1) as database_mb,
  round(100 * database_mb / 500, 1) as database_percent,
  round(database_mb - argMaxIf(toFloat(properties.database_bytes), timestamp,
    timestamp < toStartOfWeek(now(), 1) - interval 7 day) / 1048576, 1) as database_change_mb
from events
where event = 'database_daily'
  and properties.app_env = 'production'
  and timestamp >= toStartOfWeek(now(), 1) - interval 14 day
  and timestamp < toStartOfWeek(now(), 1)
```

**Jobs: failures by job**

```sql
select properties.job_name as job, sum(toInt(properties.failures)) as failures
from events
where event = 'scheduled_job_failed'
  and properties.app_env = 'production'
  and timestamp >= toStartOfWeek(now(), 1) - interval 7 day
  and timestamp < toStartOfWeek(now(), 1)
group by job
order by failures desc
```

**Jobs: days with the daily database event, out of 7**

```sql
select uniq(toDate(timestamp)) as days_with_database_daily
from events
where event = 'database_daily'
  and properties.app_env = 'production'
  and timestamp >= toStartOfWeek(now(), 1) - interval 7 day
  and timestamp < toStartOfWeek(now(), 1)
```

**Usage: active Users and Guests against the week before.** Active means any event the apps
send, from a person the app identified (`first_seen_at`, set at identify). A User has a
`username`; a Guest doesn't. People who turned off usage statistics send no events, only
anonymous Error Reports, so they aren't counted.

```sql
select
  if(person.properties.username is null, 'Guests', 'Users') as people,
  uniqIf(person_id, timestamp >= toStartOfWeek(now(), 1) - interval 7 day) as last_week,
  uniqIf(person_id, timestamp < toStartOfWeek(now(), 1) - interval 7 day) as week_before
from events
where properties.app_env = 'production'
  and event not in ('$exception', 'database_daily', 'scheduled_job_failed')
  and person.properties.first_seen_at is not null
  and timestamp >= toStartOfWeek(now(), 1) - interval 14 day
  and timestamp < toStartOfWeek(now(), 1)
group by people
```

**Usage: totals, the week's new ones, and Guests who became Users.** From the daily database
event, so the totals count everyone, opted out or not.

```sql
select
  argMax(toInt(properties.total_users), timestamp) as total_users,
  argMax(toInt(properties.total_guests), timestamp) as total_guests,
  sum(toInt(properties.new_users)) as new_users,
  sum(toInt(properties.new_guests)) as new_guests,
  sum(toInt(properties.converted_guests)) as guests_who_became_users
from events
where event = 'database_daily'
  and properties.app_env = 'production'
  and timestamp >= toStartOfWeek(now(), 1) - interval 7 day
  and timestamp < toStartOfWeek(now(), 1)
```

The event leaves at 23:59 UTC, so the week's latest one is Saturday's, sent early on Sunday
in Paris.

**Feedback: unhandled.** The Feedback waiting for the maintainer (`docs/feedback.md`): the
latest count of the week, from the daily database event. Only the count reaches PostHog.

```sql
select argMax(toInt(properties.unhandled_feedback), timestamp) as unhandled_feedback
from events
where event = 'database_daily'
  and properties.app_env = 'production'
  and timestamp >= toStartOfWeek(now(), 1) - interval 7 day
  and timestamp < toStartOfWeek(now(), 1)
```

### Grafana

One Grafana Cloud Free stack, in the EU, scrapes both projects through the Supabase Management
API's metrics route with a project-scoped access token, not the one-click Supabase integration,
which needs the Secret API key (ADR 0033). That holds only while the token route works on the Free
plan once the trial ends (#298). If it doesn't, scrape with the one-click integration instead,
ADR 0033's fallback, point the dashboard and alert rules at the `job` label it gives, and record
the switch in ADR 0033.

**Scrape jobs** (Connections → Metrics Endpoint), one per project, next to each other:

| Job name              | Project    | Interval | Auth                                |
| --------------------- | ---------- | -------- | ----------------------------------- |
| `supabase_production` | production | 1 minute | Bearer, the production scrape token |
| `supabase_staging`    | staging    | 1 minute | Bearer, the staging scrape token    |

The URL is the metrics route of the Management API for the project's ref: copy staging's and
change the ref. The job name becomes the metrics' `job` label, which the dashboard and the alert
rules select on: check it in Explore (`pg_up`) after creating a job.

**Dashboard:** import `supabase/grafana/dashboard.json` (Dashboards → New → Import). Its
**Scrape job** dropdown switches between production and staging; the project and identifier
dropdowns follow it. It reads the `grafanacloud-prom` data source, which Supabase's published
copy doesn't. When Supabase changes its dashboard, fix the copy here by hand.

**Contact point:** email, named `Watchline account address`, to the account address. Since
2026-04-20 Grafana Free emails only users of the stack, so that address must be one
(Administration → Users and access).

**Alert rules:** six, on production's job only, in the folder `Watchline`.
`supabase/grafana/alert-rules.json` is their export; there's no provisioning script, so recreate
them by hand from it (Alerting → Alert rules → New alert rule).

| Rule                       | Query                                                         | Fires when                     |
| -------------------------- | ------------------------------------------------------------- | ------------------------------ |
| Database down              | `pg_up`                                                       | below 1 for 5 min              |
| Database size above 400 MB | `sum(pg_database_size_mb)`                                    | above 400, checked every 5 min |
| Scrape stopped             | `count(pg_up)`                                                | no data for 30 min             |
| CPU above 80%              | `1 - avg(rate(node_cpu_seconds_total{mode="idle"}[5m]))`      | above 0.8 for 15 min           |
| Memory under 10%           | `node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes` | below 0.1 for 15 min           |
| Connections above 48       | `sum(pg_stat_database_num_backends)`                          | above 48 (of 60) for 10 min    |

Every query selects `job="supabase_production"`. Only Scrape stopped maps No data to Alerting;
the others map it to OK, so an expired token sends one email, not six. Each rule sends through
the contact point with a repeat interval of 5 days, so it emails when a problem starts and when
a resolved problem comes back, not on every check. Grafana can't turn repeats off, and 5 days is
as long as its notification log keeps a sent email, so a problem that lasts longer than that
emails again every 5 days. Grafana also emails when a problem resolves. The pooler's
200-connection limit isn't watched. After changing a rule in Grafana, export the folder again
(Alert rules → Export, JSON) over `supabase/grafana/alert-rules.json`.

### Scrape tokens

Each scrape job reads its project with a Supabase access token (Account → Access Tokens), limited
to that one project with **Logs: Read only**, expiring after 1 year. When a token expires, the
scrape returns no data: production's emails through Scrape stopped; staging's doesn't alert at
all, so its date is the only warning.

| Token      | Expires                          |
| ---------- | -------------------------------- |
| Production | _the date it's created + 1 year_ |
| Staging    | _the date on its token page_     |

Write the date here when a token is created. To renew one, a few days before it expires:

1. Create a new token the same way: the one project, Logs: Read only, 1 year.
2. Paste it into the scrape job's Bearer token (Connections → Metrics Endpoint → the job).
3. Check `pg_up{job="<job name>"}` in Explore returns data a couple of minutes later.
4. Revoke the old token, and update the date above.

### Before approving production

Staging and production share one PostHog project, so an Error Report issue first seen on staging
won't alert again when production meets it. Before approving a `production` deploy, open Error
tracking → Issues with the filter set to **All** (not only _Active_) and `app_env` =
`staging`, and look at what the change opened or reopened.
