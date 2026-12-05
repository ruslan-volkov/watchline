-- private.today (0025) raised on a time zone that doesn't exist. The Daily Digest takes
-- "today" from it for each due user (digest_items, 0036), and digest_due_users (0033)
-- counts such a user as due, in Europe/Paris: one bad zone would stop the whole run at that
-- user. today now falls back to Europe/Paris the same way, so "today" and "due" agree. Mark
-- and Unmark, its other callers, raised for those users too, and now work in Paris time.
--
-- pg_timezone_names is joined rather than letting `at time zone` raise, as in
-- digest_due_users. Rejected: catching the error in plpgsql, which would make a one-line
-- sql function procedural for the sake of one case.

create or replace function private.today(p_user_id uuid default auth.uid())
returns date
language sql
security invoker
set search_path = public
stable
as $$
  select (
    coalesce(nullif(current_setting('app.now', true), '')::timestamptz, now())
      at time zone coalesce(
        (select z.name
           from public.profiles p
           join pg_catalog.pg_timezone_names z on z.name = p.timezone
          where p.id = p_user_id),
        'Europe/Paris')
  )::date;
$$;
