-- A Guest who accepted usage statistics has their id on the Error Reports sent from their
-- browser (ADR 0030). The cleanup (0043) deleted the Guest and left those reports, and the
-- PostHog person they belong to, which never expires. The privacy policy promises that a
-- Guest's data goes after 30 days of inactivity (#437), so the cleanup now queues each Guest
-- it deletes in private.analytics_erasures (0063), and the hourly erase-analytics job asks
-- PostHog to erase them, as it does after a Delete Account.
--
-- Every deleted Guest is queued, not only those who accepted: that answer is stored in their
-- browser, so the database can't tell them apart. Delete Account does the same for Users.
--
-- The delete and the queueing are one statement, so neither can happen without the other.
-- Rejected: a trigger on auth.users, which would also fire on Delete Account, whose function
-- queues before deleting on purpose.
--
-- Guests deleted before this migration are not queued: their ids are gone. What PostHog
-- holds about them has to be found there, by is_guest.
--
-- Who is inactive doesn't change, nor who may run the function: create or replace keeps the
-- revoke of 0043. It still runs as the job's role, which owns the queue.

create or replace function private.delete_inactive_guests()
returns integer
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_now timestamptz := private.now();
  v_cutoff timestamptz := v_now - interval '30 days';
  v_deleted integer;
begin
  -- greatest() ignores the null last_sign_in_at and refreshed_at. A session refreshed or
  -- an entry written after the cutoff keeps the Guest, which is the same as comparing the
  -- latest one.
  with deleted as (
    delete from auth.users u
     where u.is_anonymous
       and greatest(u.last_sign_in_at, u.created_at) <= v_cutoff
       and not exists (
         select 1 from public.watch_entries w
          where w.user_id = u.id
            and w.updated_at > v_cutoff)
       -- refreshed_at is a timestamp without time zone, in UTC.
       and not exists (
         select 1 from auth.sessions s
          where s.user_id = u.id
            and greatest(s.updated_at, s.refreshed_at at time zone 'UTC') > v_cutoff)
    returning u.id
  ), queued as (
    insert into private.analytics_erasures (user_id, queued_at)
    select id, v_now from deleted
    on conflict (user_id) do nothing
  )
  select count(*) into v_deleted from deleted;
  return v_deleted;
end;
$$;
