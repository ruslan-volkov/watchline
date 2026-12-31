-- The privacy policy promises that an account unused for 3 years is erased, after a warning
-- by email (#412, #440). Nothing did that. Now a daily job warns each User inactive for 3
-- years less 30 days, in their Language, that their account will be erased on a given day,
-- and erases it on that day unless they came back in between.
--
-- Activity is measured as the Guest cleanup measures it (0043, ADR 0007): the latest of the
-- sign-in, the account's creation, a session refresh and a write to a Watch Entry. So a User
-- who only opens the app to read their list is kept: the refresh is the visit, as long as a
-- daily run sees it. Signing out deletes the session, so a visit and a sign-out between two
-- runs leave no trace: the email asks a User to sign in again, which last_sign_in_at keeps.
-- private.last_activity() writes that measure for one User. Rejected: rewriting
-- private.delete_inactive_guests() on top of it, which would replay a shipped function to
-- change no behaviour; its not-exists form also suits a scan over every Guest.
--
-- private.inactivity_warnings holds one row per warned User: when the warning was sent and the
-- day it names. The erase-inactive-users Edge Function records it only once the email service
-- has accepted the email, so a warning that failed to send leaves no row, and a User with no
-- row is never due: no warning, no erasure. A User is due once that day has come (in UTC) and
-- their last activity is no later than the warning. Any activity after it makes the row stale:
-- the User is not erased, and once inactive long enough again is listed for a new warning,
-- which replaces the old row. The row references the User and goes with them.
--
-- A session a warned User refreshed is the only trace of their visit, and signing out deletes
-- it. So inactive_users_due_erasure first copies each warned User's last activity into the
-- row's active_at, which private.last_activity() also reads and a new warning leaves alone:
-- the visit is kept once a run has seen it. Rejected: deleting the warning instead, after which
-- the User's activity would look 3 years old again, and they would be warned the next day.
--
-- The function, not the database, erases: an avatar is a file in Storage, which no delete in
-- SQL reaches, and Delete Account's order applies (ADR 0013): avatar files first, then the
-- erasure queued in private.analytics_erasures (0063), then the User. Rejected: queueing and
-- deleting here, as the Guest cleanup does, which would leave a User's photo behind.
--
-- The three functions are security definer, as the analytics erasure queue's are, and only
-- service_role may run them: they read auth.users, which the Data API does not serve, and
-- list emails. A Guest is never listed (is_anonymous), since their own cleanup comes first.
-- inactive_users_to_warn takes an optional list of addresses: outside production the function
-- passes the maintainer's own, so staging never warns, and so never erases, anyone else.
-- Each run reads a bounded number of Users, the longest inactive first, and the earliest due
-- first.
--
-- The job goes through private.call_edge_function (0060), so a failing run is reported like
-- the others. It runs at 05:15 UTC, after the Guest cleanup (04:30). cron.schedule upserts on
-- the job name, so replaying is safe.

create table private.inactivity_warnings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  warned_at timestamptz not null,
  erase_on date not null,
  active_at timestamptz
);

alter table private.inactivity_warnings enable row level security;
revoke all on private.inactivity_warnings from public, anon, authenticated, service_role;

create function private.last_activity(p_user_id uuid)
returns timestamptz
language sql
stable
security invoker
set search_path = public
as $$
  -- greatest() ignores nulls: a User never signed in again, with no entry or no session.
  -- refreshed_at is a timestamp without time zone, in UTC.
  select greatest(
    (select greatest(u.last_sign_in_at, u.created_at) from auth.users u where u.id = p_user_id),
    (select max(w.updated_at) from public.watch_entries w where w.user_id = p_user_id),
    (select max(greatest(s.updated_at, s.refreshed_at at time zone 'UTC'))
       from auth.sessions s where s.user_id = p_user_id),
    (select w.active_at from private.inactivity_warnings w where w.user_id = p_user_id));
$$;

revoke execute on function private.last_activity(uuid) from public, anon, authenticated, service_role;

create function public.inactive_users_to_warn(p_limit integer, p_only_emails text[] default null)
returns table (user_id uuid, email text, language public.app_language, erase_on date)
language sql
stable
security definer
set search_path = public
as $$
  select u.id, u.email::text, coalesce(p.language, 'en'),
         ((private.now() + interval '30 days') at time zone 'UTC')::date
    from auth.users u
    left join public.profiles p on p.id = u.id
    left join private.inactivity_warnings w on w.user_id = u.id
    cross join lateral (select private.last_activity(u.id) as at) a
   where not u.is_anonymous
     and u.email is not null
     and (p_only_emails is null or lower(u.email) = any (p_only_emails))
     and a.at <= private.now() - interval '3 years' + interval '30 days'
     and (w.user_id is null or w.warned_at < a.at)
   order by a.at, u.id
   limit p_limit;
$$;

revoke execute on function public.inactive_users_to_warn(integer, text[]) from public, anon, authenticated;
grant execute on function public.inactive_users_to_warn(integer, text[]) to service_role;

create function public.record_inactivity_warning(p_user_id uuid, p_erase_on date)
returns void
language sql
security definer
set search_path = public
as $$
  insert into private.inactivity_warnings (user_id, warned_at, erase_on)
  values (p_user_id, private.now(), p_erase_on)
  on conflict (user_id) do update
    set warned_at = excluded.warned_at, erase_on = excluded.erase_on;
$$;

revoke execute on function public.record_inactivity_warning(uuid, date) from public, anon, authenticated;
grant execute on function public.record_inactivity_warning(uuid, date) to service_role;

create function public.inactive_users_due_erasure(p_limit integer)
returns table (user_id uuid)
language plpgsql
security definer
set search_path = public
as $$
begin
  -- The API's authenticator loads safeupdate, which refuses an update without a where, even here.
  update private.inactivity_warnings w
     set active_at = private.last_activity(w.user_id)
   where w.active_at is distinct from private.last_activity(w.user_id);

  return query
  select w.user_id
    from private.inactivity_warnings w
    join auth.users u on u.id = w.user_id
   where not u.is_anonymous
     and w.erase_on <= (private.now() at time zone 'UTC')::date
     and private.last_activity(w.user_id) <= w.warned_at
   order by w.erase_on, w.user_id
   limit p_limit;
end;
$$;

revoke execute on function public.inactive_users_due_erasure(integer) from public, anon, authenticated;
grant execute on function public.inactive_users_due_erasure(integer) to service_role;

-- Each erasure and each email is a request of its own, so a run outlasts the default 5 s.
select cron.schedule(
  'watchline-erase-inactive-users',
  '15 5 * * *',
  $job$select private.call_edge_function('watchline-erase-inactive-users', 'erase-inactive-users', '{}', 150000)$job$
);
