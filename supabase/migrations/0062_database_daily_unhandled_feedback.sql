-- Feedback lands in private.feedback, where only the maintainer reads it (0061), and nothing
-- told the maintainer it was there: no alert or email per Feedback, which spec #421 leaves
-- out. So the daily database event (0059) now also carries `unhandled_feedback`, the number
-- of Feedback with no handled date, and the Weekly Report shows the week's latest value
-- (docs/deployment.md). A Feedback can wait up to a week before the maintainer learns of it,
-- and a flood up to a week before it is noticed; the spec accepts both.
--
-- Only the count leaves the database: nothing from a Feedback's content, sender or context
-- goes to PostHog. It counts every unhandled Feedback, whenever it was sent, rather than the
-- day's new ones, since the question is how many are waiting; Feedback deleted at 12 months
-- (0061) stops being counted then, handled or not. Rejected: a separate event, which would
-- add a second heartbeat and a second send for one number.
--
-- This replaces private.database_daily_properties() with the same body plus that property;
-- every other property is computed as before. It stays security invoker: pg_cron runs it as
-- postgres, who owns private.feedback. Its grants are re-stated, unchanged.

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
    'unhandled_feedback',
      (select count(*) from private.feedback f where f.handled_at is null),
    'app_env', (select decrypted_secret from vault.decrypted_secrets where name = 'app_env')
  );
end;
$$;

revoke execute on function private.database_daily_properties() from public, anon, authenticated, service_role;
