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

- Each pull request that touches the web (`apps/web`, `packages`, the dependencies) gets a
  preview built against staging. Its address is on the pull request, as a deployment to
  `staging`.
- A push to `master` deploys the staging site, then production once a person approves the
  `production` environment: the same approval, and the same check of staging, as the
  database.
- A run by hand (`gh workflow run deploy-web.yml`) deploys `master` to staging, then
  production after the approval, without waiting on any database run.

### Deploy order

The web never runs ahead of the database it calls. When the push also starts Deploy Supabase
(a migration, an Edge Function or `supabase/config.toml`), each web job builds, then waits
(`scripts/waitForDatabaseDeploy.ts`):

- staging waits for Deploy Supabase's `staging` job, and fails if that job failed;
- production waits for the whole Deploy Supabase run, and fails if any of it failed (a failed
  `staging` job only skips the database `production` job).

Both workflows wait for the `production` approval: approve them together. The web's
production job waits up to 2 hours for the database's; past that it fails, and re-running it
after the database shipped deploys it. A failed web job after a failed database job is
expected: fix the database, then re-run both. A push that ships no database change deploys
the web at once.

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

The addresses are `https://watchline-staging.vercel.app` and `https://watchline.vercel.app`
if the names were free; otherwise the project's Settings → Domains shows its own.

### Secrets and variables

The workflow reads them from the GitHub environment of the job: `staging` for previews and
the staging site, `production` for production.

| Name                     | Kind     | Value                                                                                                                        |
| ------------------------ | -------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `VERCEL_TOKEN`           | secret   | A Vercel token (Account Settings → Tokens) scoped to the team that owns the projects. One token can serve both environments. |
| `VERCEL_ORG_ID`          | variable | The team's ID (Team Settings → General), or the user's ID for a personal account.                                            |
| `VERCEL_PROJECT_ID`      | variable | The environment's project ID (Project Settings → General).                                                                   |
| `VITE_SUPABASE_URL`      | variable | The environment's Supabase project URL, `https://<ref>.supabase.co`.                                                         |
| `VITE_SUPABASE_ANON_KEY` | variable | Its anon (publishable) key. It ships in the bundle, so it's a variable, not a secret.                                        |
| `WEB_URL`                | variable | The site's address, as above. The job checks it sends the Content-Security-Policy after each deploy.                         |

```bash
gh secret set VERCEL_TOKEN --env staging      # then --env production
gh variable set VERCEL_PROJECT_ID --env staging --body <id>
```

`staging` must accept deployments from every branch (Settings → Environments → staging →
Deployment branches: No restriction), or previews wait forever. `production` keeps its
required reviewers. Pull requests from forks and Dependabot get no environment secrets, so
they get no preview.

### Supabase URLs

Each Supabase project's Authentication → URL Configuration lists its web addresses. Sign-in
is by password and needs no redirect, but the e-mails Supabase sends (confirmation, password
reset) link to the Site URL, and any other redirect must be listed.

- Staging: Site URL `https://watchline-staging.vercel.app`; redirect URLs that address plus
  the previews, `https://watchline-staging-*-<team-slug>.vercel.app/**`.
- Production: Site URL `https://watchline.vercel.app`, and the same address in the redirect
  URLs.

Use the actual addresses from Vercel if the names differ.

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
Set them once per project, and again whenever `supabase/functions/.env.example` gains one
(the workflow stops until it exists):

```bash
supabase secrets set --env-file supabase/functions/.env --project-ref <ref>
```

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

## Scheduled digest

`0018_digest_schedule.sql` declares the `pg_cron` job, which reads two values from Vault at
call time. Set them once per project, in the SQL editor:

```sql
select vault.create_secret('<project base URL>', 'project_url');
select vault.create_secret('<CRON_SECRET of the deployed function>', 'digest_cron_secret');
```

Without them, the job fails when it fires, and the reason shows up in
`cron.job_run_details`.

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
re-sync: `0045` marks each copy with no English as never synced (`synced_at` null). The
workflow deploys the new `sync-media` right after pushing `0045`, in the same job. Then:

1. Wait for the next nightly run (02:00 UTC), or start one by hand in the SQL editor, with the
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

   A run refreshes the copies marked never synced first. Its summary
   (`{ cadence, due, refreshed, failed }`) is in `net._http_response` and the function's logs.
2. Check what is left. Only Media someone tracks are refreshed by the schedule; any other
   copy is refreshed the next time someone opens its details.

   ```sql
   select count(*) from public.media m
    where m.title_en is null
      and exists (select 1 from public.watch_entries w where w.media_id = m.id);
   ```

   Start another run while it isn't 0 and the last run's `refreshed` wasn't 0: a run stops
   at the function's time limit, and each Media now costs two TMDB calls per page.
3. If the count stops going down with copies that have a `synced_at` (an old `sync-media`
   synced them between the push and the deploy), mark them again and go back to step 1:
   `update public.media set synced_at = null where title_en is null;` Nothing else on the
   row changes, and no trigger is on `media`.

Do it on staging first, then on production after the approval.

## Guest cleanup

`0043_delete_inactive_guests.sql` adds `watchline-delete-inactive-guests` (`30 4 * * *`, UTC),
which deletes every Guest inactive for 30 days, with their Watch Entries and Marks (ADR 0007).
It runs `private.delete_inactive_guests()` in SQL, so it needs no Vault secret and no Edge
Function: pushing `0043` turns it on in each project, staging first. Whether each run
succeeded is in `cron.job_run_details`.

## EAS environments

Run every `eas` command from `apps/mobile`, where `eas.json` and the app config live.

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

> ⚠️ `eas env:pull` writes to `apps/mobile/.env.local` by default, the file
> `apps/mobile/scripts/use-local-backend.sh` uses to point at the local stack. Always pass `--path`,
> otherwise your local dev silently goes back to production.

## E-mail confirmation

By default, Supabase requires e-mail confirmation at sign-up (no immediate session). For
smooth personal use, turn it off:
**Supabase Dashboard → Authentication → Sign In / Providers → Email → uncheck "Confirm email".**
Without that, after signing up you have to click the link in the e-mail before you can sign
in (the app handles this case and shows a message).
