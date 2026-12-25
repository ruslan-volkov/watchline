-- "Now, unless a test has set app.now" was written out 20 times in 14 migrations, each a
-- chance to forget the empty string that a rolled-back set_config leaves behind. New
-- migrations call private.now() instead.
--
-- The migrations that hold the long form have shipped and stay as they are. Rejected:
-- replacing every function that uses it here, which would replay 14 migrations' worth of
-- functions to change no behaviour.
--
-- It reads a setting and no table, so it is security invoker and gives a Guest nothing to
-- refuse. authenticated may run it, as private.today (0025), because policies and security
-- invoker functions run as the caller. It is stable, like now() itself. pg_catalog.now() is
-- written in full so the two can't be confused.

create function private.now()
returns timestamptz
language sql
stable
security invoker
set search_path = public
as $$
  select coalesce(nullif(current_setting('app.now', true), '')::timestamptz, pg_catalog.now());
$$;

revoke execute on function private.now() from public, anon;
grant execute on function private.now() to authenticated, service_role;
