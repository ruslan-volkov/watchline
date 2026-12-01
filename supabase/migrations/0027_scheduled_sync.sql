-- The copy of the Catalogue (0023, 0024) was refreshed only when someone opened a Media's
-- detail screen. A Release Date or a Return announced while nobody looked stayed unknown,
-- so the Timeline and the Daily Digest worked from stale dates, and a Returning Series
-- (Reopen, 0026) waited for its user to open it.
--
-- pg_cron now asks sync-media to refresh the tracked Media on a schedule, using the same
-- Vault-secret pattern as the digest (0018):
-- - nightly, what can still change soon: Series that are Unreleased or Running, Movies
--   whose Release Date is ahead or not announced, and anything never copied (synced_at
--   null, a row from before 0023) or whose Run isn't known.
-- - weekly, Series whose Run is Ended or Canceled: they rarely change, but a Catalogue
--   does revive a Series now and then, and that is a Return too.
-- A Movie already out is not refreshed on a schedule; opening it still refreshes it.
-- Only tracked Media (any entry, whatever its Status) are due: Completed ones are the ones
-- Reopen needs.
--
-- due_media picks them. It lives in the database so the rules are tested with the rest of
-- the copy (pgTAP), and it is service-role only: it lists what every user tracks. It reads
-- media and watch_entries, which service_role already selects (0010, 0023), so it runs as
-- the caller. "Today" for a Release Date is the UTC date: the schedule is not any one
-- user's, and a Movie out today is still refreshed once more.
--
-- The nightly run is at 02:00 UTC, before the Daily Digest's morning hours in Europe (the
-- digest runs hourly and matches each user's local digest_time, 09:00 by default). The
-- weekly run is on Monday at 03:00 UTC, so the two don't overlap.
--
-- Auth: sync-media is deployed with verify_jwt off, like daily-digest, because pg_cron has
-- no session. It checks the x-cron-secret header for a cadence and a user's token for
-- everything else. The header reuses the `digest_cron_secret` Vault secret: every Edge
-- Function of a project reads the same CRON_SECRET, so one value serves both schedules
-- and no new secret has to be set by hand.

create or replace function public.due_media(p_cadence text)
returns setof uuid
language plpgsql
stable
security invoker
set search_path = public
as $$
declare
  v_today date :=
    (coalesce(nullif(current_setting('app.now', true), '')::timestamptz, now())
      at time zone 'UTC')::date;
begin
  if p_cadence is null or p_cadence not in ('nightly', 'weekly') then
    raise exception 'bad_cadence' using errcode = 'P0001';
  end if;

  return query
  select m.id
    from public.media m
   where exists (select 1 from public.watch_entries w where w.media_id = m.id)
     and case p_cadence
           when 'nightly' then
             m.synced_at is null
             or (m.media_type = 'tv'
                 and (m.run is null or m.run in ('unreleased', 'running')))
             or (m.media_type = 'movie'
                 and (m.release_date is null or m.release_date >= v_today))
           else
             m.synced_at is not null
             and m.media_type = 'tv'
             and m.run in ('ended', 'canceled')
         end
   -- Oldest copies first, so a run cut short by the time limit refreshed those.
   order by m.synced_at nulls first, m.id;
end;
$$;

revoke execute on function public.due_media(text) from public, anon, authenticated;
grant execute on function public.due_media(text) to service_role;

-- ============ The schedule ============
do $$
begin
  if not exists (select 1 from pg_extension where extname = 'supabase_vault') then
    raise exception 'supabase_vault is required by the sync schedule but is not enabled';
  end if;
end $$;

-- Neither Vault value is seeded here, for the reasons given in 0018. A run takes longer
-- than pg_net's 5-second default, so the request waits up to the function's own limit
-- (150 s) before pg_net records it as timed out.
-- cron.schedule upserts on the job name, so replaying this is safe.
select cron.schedule(
  'watchline-sync-nightly',
  '0 2 * * *',
  $job$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url')
           || '/functions/v1/sync-media',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'digest_cron_secret')
    ),
    body := '{"cadence": "nightly"}'::jsonb,
    timeout_milliseconds := 150000
  );
  $job$
);

select cron.schedule(
  'watchline-sync-weekly',
  '0 3 * * 1',
  $job$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url')
           || '/functions/v1/sync-media',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'digest_cron_secret')
    ),
    body := '{"cadence": "weekly"}'::jsonb,
    timeout_milliseconds := 150000
  );
  $job$
);
