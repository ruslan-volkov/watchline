-- Nothing told the developer how close a project was to its free-tier limits (1 GB of
-- storage, 500 MB of database) until Supabase emailed that one was exceeded, and nothing
-- counted the people who send no analytics event: Guests who never act, and anyone who
-- opted out. Once a day, each hosted project now sends PostHog one `database_daily` event
-- (ADR 0033) with storage size, database size, total Users and Guests, the day's new ones,
-- and the Guests who became Users that day. Because it arrives daily, its absence is also
-- the alert for a dead cron, a missing Vault secret or a paused project.
--
-- When a Guest becomes a User. auth.users does not say: a converted Guest is a row whose
-- is_anonymous went from true to false, and updated_at moves with every later change to
-- the account. GoTrue's auth.audit_log_entries was rejected for the reason given in 0052
-- (not a public API, and hosted projects can stop writing it). So a trigger on auth.users
-- records the time in private.guest_conversions when is_anonymous goes from true to false,
-- as 0052 counts Guest creations. Unlike 0052's daily counter, it keeps one row per User:
-- converted Users are kept, not cleaned up, and the row goes with the account when it is
-- deleted, as that User leaves the day's new Users too. Counting starts with this
-- migration: there is no backfill, since no column holds the past conversions.
--
-- New Guests are 0052's count for the day, which keeps a Guest who signed up or was
-- cleaned up since. New Users are the Users created that day who were never a Guest: a
-- Guest who signs up keeps the created_at of the Guest, and is counted as a conversion.
--
-- The properties are built by private.database_daily_properties(), apart from the send,
-- so pgTAP checks them; "today" is the UTC day of app.now, as in 0043 and 0052. The job
-- runs at 23:59 UTC, at the end of the day it counts, so the Weekly Report's Monday-to-
-- Sunday week holds seven of them. What happens in the last minute of a day is counted in
-- no day's new Users or Guests (it is in the totals); reporting the previous complete day
-- shortly after midnight was rejected because it would date every event a day after what
-- it counts.
--
-- The send reads two new Vault secrets, set by hand in each hosted project like
-- `project_url` and `digest_cron_secret` (0018): `posthog_project_key` and `app_env`
-- (`staging` or `production`, which share one PostHog project). seed.sql sets neither, so
-- the local stack sends nothing; a project missing either sends nothing too, since an event
-- with no app_env would mix staging into production, and the missing heartbeat says so.
-- The function returns whether it queued the event, so a run by hand in the SQL editor
-- shows it.
--
-- Everything lives in `private`, so PostgREST serves none of it, and only its owner runs
-- it: pg_cron runs the job as postgres, who reads auth.users, storage.objects and Vault, so
-- the functions run as the invoker. Only the trigger's function is security definer,
-- because GoTrue updates auth.users as supabase_auth_admin, which may not write to private.

create table private.guest_conversions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  converted_at timestamptz not null
);

alter table private.guest_conversions enable row level security;
revoke all on private.guest_conversions from public, anon, authenticated, service_role;

create or replace function private.record_guest_conversion()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into private.guest_conversions (user_id, converted_at)
  values (new.id, now())
  on conflict (user_id) do nothing;
  return new;
end;
$$;

revoke execute on function private.record_guest_conversion() from public, anon, authenticated, service_role;

create trigger on_auth_guest_converted
after update of is_anonymous on auth.users
for each row when (old.is_anonymous and not new.is_anonymous)
execute function private.record_guest_conversion();

create or replace function private.database_daily_properties()
returns jsonb
language plpgsql
stable
security invoker
set search_path = public
as $$
declare
  v_today date :=
    (coalesce(nullif(current_setting('app.now', true), '')::timestamptz, now())
      at time zone 'UTC')::date;
  v_start timestamptz := v_today::timestamp at time zone 'UTC';
  v_end timestamptz := (v_today + 1)::timestamp at time zone 'UTC';
begin
  return jsonb_build_object(
    'storage_bytes',
      (select coalesce(sum((o.metadata->>'size')::bigint), 0) from storage.objects o),
    'database_bytes', pg_database_size(current_database()),
    'total_users', (select count(*) from auth.users u where not u.is_anonymous),
    'total_guests', (select count(*) from auth.users u where u.is_anonymous),
    'new_users',
      (select count(*) from auth.users u
        where not u.is_anonymous and u.created_at >= v_start and u.created_at < v_end
          and not exists (select 1 from private.guest_conversions c where c.user_id = u.id)),
    'new_guests',
      (select coalesce(sum(g.guests), 0) from private.guest_creations g where g.day = v_today),
    'converted_guests',
      (select count(*) from private.guest_conversions c
        where c.converted_at >= v_start and c.converted_at < v_end),
    'app_env', (select decrypted_secret from vault.decrypted_secrets where name = 'app_env')
  );
end;
$$;

revoke execute on function private.database_daily_properties() from public, anon, authenticated, service_role;

create or replace function private.send_database_daily()
returns boolean
language plpgsql
volatile
security invoker
set search_path = public
as $$
declare
  v_key text := (select decrypted_secret from vault.decrypted_secrets
                  where name = 'posthog_project_key');
  v_properties jsonb := private.database_daily_properties();
begin
  if coalesce(v_key, '') = '' or coalesce(v_properties->>'app_env', '') = '' then
    return false;
  end if;
  perform net.http_post(
    url := 'https://eu.i.posthog.com/i/v0/e/',
    headers := jsonb_build_object('Content-Type', 'application/json'),
    body := jsonb_build_object(
      'api_key', v_key,
      'event', 'database_daily',
      'distinct_id', 'watchline-database',
      'properties', v_properties || jsonb_build_object('$process_person_profile', false)
    )
  );
  return true;
end;
$$;

revoke execute on function private.send_database_daily() from public, anon, authenticated, service_role;

-- cron.schedule upserts on the job name, so replaying this is safe.
select cron.schedule(
  'watchline-database-daily',
  '59 23 * * *',
  'select private.send_database_daily()'
);
