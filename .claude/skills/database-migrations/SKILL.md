---
name: database-migrations
description: "Write, test and ship a Supabase migration for Ostensibly: tables, columns, RLS policies, grants, functions, triggers. Use when a change touches the database schema or permissions, or when adding a file under supabase/migrations/."
---

# Database migrations

Ostensibly's database is Supabase Postgres. The schema lives in `supabase/migrations/`, the permission tests in `supabase/tests/database/`. Clients reach tables through the Data API (PostgREST) as `authenticated`; Edge Functions reach them as `service_role`.

## Writing the file

- One concern per file, named `NNNN_snake_case_summary.sql`, numbered after the highest existing one. Never edit a migration that has shipped: write a new one.
- Open with a comment that says **why**, not what: the problem, and what was considered and rejected. Read `0010`, `0011` and `0015` before writing one; they are the house style.
- Every migration must replay on an empty database. CI starts a fresh Postgres and applies every file in order, so a migration that only works on top of production's history fails there.
- A **backfill** (an `update` that fills existing rows) is not a user's edit, so it changes only the columns it fills. Before writing one, list the triggers on the table (`grep -rn "on public.<table>" supabase/migrations`). Wrap the `update` in `disable trigger` / `enable trigger` for each one that would also write the row: `watch_entries_set_updated_at` would otherwise move every entry's `updated_at` to the deploy time and reorder every user's list. That can't be undone after the push.

## Permissions: two layers, both required

A table is reachable only when the role holds a **grant** and a **policy** lets the row through. A grant without a policy returns zero rows; a policy without a grant returns `42501`. Write both, and make them agree, so the migration alone tells a reader what the API can do.

- **Revoke before granting** on every new table: `revoke all on public.<table> from anon, authenticated, service_role;` then grant exactly what the policies allow. `0015` is the incident this rule comes from. `supabase/roles.sql` gives local and CI databases the hosted default privileges before the first migration, so a missing revoke shows up in the tests. `db push` leaves that file out: never pass it `--include-roles`.
- Grant column-level `update (col, ...)` when callers may change only some columns.
- `anon` gets nothing unless a feature is explicitly public.
- `service_role` bypasses RLS but still needs grants: give each Edge Function only what it touches, and say which function in a comment.
- Enable RLS on every new table in the same migration that creates it.
- Add every new table, view and function in `public` or `private` to `expected_access` in `supabase/tests/database/access.test.sql`, with who may use it (`nobody` when only `service_role` or the owner does). It reads the grants from the catalogue, so an object you leave out fails. Write what you intend, not what the database gives. It checks grants and that RLS is on, not what a policy lets through: test that separately.

### Guests

A **Guest** (ADR 0007) is an anonymous user: they hold `authenticated`, so every policy and grant above lets them in. They may only keep their own list (Watch Entries, Marks, the list functions). Every new table or `security definer` function outside that scope needs both:

- **A refusal.** On a table, a restrictive policy next to the permissive ones: `create policy "<table>_no_guests" on public.<table> as restrictive for all to authenticated using (not private.is_guest()) with check (not private.is_guest());`. In a `security definer` function, which bypasses RLS, an explicit check, shaped like the refusal RLS gives: a function that writes or acts raises, `if private.is_guest() then raise exception 'guest_not_allowed' using errcode = '42501'; end if;`; a function that only reads answers a Guest with no rows, `where not private.is_guest()`, as RLS does on a select (`search_profiles` in `0042`), so the screen that calls it shows an empty state rather than an error.
- **A pgTAP test run as a Guest**, in `guests.test.sql` (or `guests_profile.test.sql` for Profile, NAS and push): an `auth.users` row with `is_anonymous = true`, and JWT claims carrying `"is_anonymous": true`. The test goes red when the refusal is removed: a refusal the grants already give (a write `authenticated` can't make at all) proves nothing about Guests, so check the grant itself there (`has_table_privilege`) and test the Guest's refusal where the write really happens.

`private.is_guest()` reads the caller's JWT. Code running as `service_role` (an Edge Function's admin client, a cron job) has no caller's JWT, so it identifies Guests by `auth.users.is_anonymous` instead, in SQL: `join auth.users u on u.id = ... where not u.is_anonymous`. The Data API doesn't serve `auth`, so an Edge Function needs a database function that does this join.

## Functions

- Helpers called only from policies live in the `private` schema (not served by PostgREST), so they don't become `/rest/v1/rpc/...` endpoints. See `0011`.
- `security definer` functions always `set search_path = public`, and `revoke execute ... from public, anon` before granting.
- The current time is `private.now()`, which a test sets with `set_config('app.now', ..., true)`. `scripts/sqlClock.test.ts` refuses the long form in a new migration.
- Functions meant to be called over RPC stay in `public`, and their grants are explicit.

## Testing

Every migration that changes who can read or write what gets a pgTAP test in `supabase/tests/database/`, following `rls.test.sql` and `recommendations.test.sql`:

- `begin; select plan(N); ... select * from finish(); rollback;`
- Fixtures inserted as the owner (RLS bypassed), then `set local role authenticated` plus the JWT claim for each user under test, `reset role` between actors.
- Test the refusals, not only the happy path: the stranger, the hidden friend, the column a user must not update, the over-long value the check constraint rejects.
- A backfill's test replays the migration over a row written before it (run the statements the CLI recorded in `supabase_migrations.schema_migrations` for that migration's name) and asserts both sides: the filled column holds the right value, and the columns the backfill leaves alone, `updated_at` included, hold exactly what they held before.
- Assert exactly only what the test controls. A value read from shared state that other sessions also change (`pg_database_size`, a table's row count, `clock_timestamp()`) differs between two reads: assert the delta from a reading taken before the fixtures, as `database_daily.test.sql` does for the User counts, or a range. Comparing two such reads with `is()` fails now and then in CI, by however much the database moved between them.
- Prove a write policy with a statement that has no `where` and no `returning`, then read the rows back as the owner (`own_rows.test.sql`). Either clause applies the SELECT policy too, which can hide a write policy that lets everyone in.

Run locally with `supabase start` then `npm run test:db`. CI runs the same.

After adding or changing a policy, also run `npm run test:db:policies`: it removes each policy, then replaces its condition by `true`, and names every change no test notices. It needs Docker and starts its own database, so it leaves a running stack alone. When another policy gives the same result, and only then, add the change to `overlappingPolicies` in `scripts/policyMutants.ts` with the reason. CI runs it weekly (ADR 0028).

## After the schema changes

- Regenerate the database types from the local database with `npm run db:types` (it writes `packages/domain/src/db.ts`) and fix the type errors it surfaces; `npm run typecheck` must pass.
- If an Edge Function's access changed, update its `service_role` grants in the same migration.

## Shipping

Both hosted projects' migration histories match these files (repaired 2026-11-26/27), so `supabase db push` is the way a migration ships. `.github/workflows/deploy-supabase.yml` runs it: staging first, then production (see `docs/deployment.md`).

1. When a PR adding a migration merges, the workflow pushes it to staging. It runs `supabase db push --dry-run` first and pushes only if the dry run lists exactly the files the merge added.
2. Check the change on staging. A free project pauses after 7 days of low activity, so restore it first if it's paused; the staging job fails on a paused project.
3. Approve the `production` environment on the run. Production is pushed only if its dry run lists exactly what staging took.

Before marking the PR ready, run the full `npm run test:e2e` on its branch. Other pull requests skip it (ADR 0035), but a merged migration changes staging's data at once and can't be fixed forward like code.

A migration that reads a Vault secret (as `0018` and `0027` do) needs that secret in each project's Vault before it's pushed; say so in the PR description. The workflow stops before staging on such a migration: set the secrets, then run it by hand (`gh workflow run deploy-supabase.yml -f vault_ready=true`).

Never change the schema from the dashboard or the SQL editor: a change that bypasses the files is exactly the drift the repair removed. If a hotfix had to go in that way, write it as a migration file and mark it applied with `supabase migration repair`.

Migrations reach the hosted projects only through that workflow, which a person approves for production. Leave `db push` and `migration repair` against a hosted project to the workflow and to a person.
