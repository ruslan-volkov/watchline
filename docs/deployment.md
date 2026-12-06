# Deployment

There are two hosted Supabase projects, staging and production, and the repo names neither:
`<ref>` stands for the target project's ID. Everything goes through staging before
production. Migrations ship through a workflow; the rest is by hand, so being on `master`
doesn't mean being deployed.

## Migrations

`.github/workflows/deploy-migrations.yml` ships them. A merge to `master` that adds a migration
pushes it to staging, after a dry run that must list exactly the files the merge added. Check
the change on staging, then approve the run's `production` environment: production is pushed
after a dry run that must list exactly what staging took. Either job fails rather than push
anything else.

- A migration that reads Vault stops the workflow before staging. Set the secret in both
  projects' Vault, then `gh workflow run deploy-migrations.yml -f vault_ready=true`.
- A free project pauses after 7 days of low activity, and the staging job then fails: restore
  it and re-run the job.
- The token is a scoped one per environment (`gh secret set SUPABASE_ACCESS_TOKEN --env <env>`),
  limited to that project, with Project settings, API keys, API key secrets and Connection
  pooling at Read, and Database at Read and write. Without Connection pooling, link records no
  IPv4 pooler and the push fails on the runner's missing IPv6.
- Set up once: the variable `SUPABASE_PROJECT_REF` in each environment (`staging`,
  `production`), and required reviewers on `production`. No database password: the CLI logs in with a temporary role it
  creates through the token, as it does after `supabase login` on a laptop.

By hand, only when the workflow can't (it never links your machine to a project):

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

```bash
supabase secrets set --env-file supabase/functions/.env --project-ref <ref>
supabase functions deploy daily-digest --project-ref <ref>
supabase functions deploy notify-friend-request --project-ref <ref>
supabase functions deploy notify-friend-accepted --project-ref <ref>
supabase functions deploy recommend-media --project-ref <ref>
supabase functions deploy sync-media --no-verify-jwt --project-ref <ref>
supabase functions deploy nas-download-complete --no-verify-jwt --project-ref <ref>
```

Deploy every function whose folder changed, and every function when `supabase/functions/_shared/`
changed: all of them bundle it. Push the migrations first, because the functions call database
functions they add (`push_recipients`, `forget_push_tokens`, `apply_media_snapshot`,
`record_media_sync_failure`, `due_media`). Since `0023` the app can't write `media` itself, so adding a title
fails until `sync-media` is deployed: deploy it right after pushing `0023`. Likewise, deploy
`sync-media` right after pushing `0024`: until then the old function applies Series snapshots
without Seasons, which empties their Episode lists until the next sync. Deploy `sync-media`
right after pushing `0027` too: the scheduled jobs post `{ cadence }`, which the old function
rejects, and it would keep JWT verification on.

`nas-download-complete` skips JWT verification: Radarr and Sonarr don't send one, and the
webhook address carries a personal token instead (`nas_webhook_tokens` table).
`daily-digest` and `sync-media` skip it too, through `verify_jwt = false` in
`supabase/config.toml`: `pg_cron` has no session, and the `x-cron-secret` header is its gate.
`sync-media` checks a signed-in user's token itself for every other call. After deploying,
check in the dashboard that all three still show JWT verification off.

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
