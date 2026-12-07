-- A Guest (ADR 0007) is a Supabase anonymous user: they hold the `authenticated` role, so
-- every policy written `to authenticated` lets them in. What tells them apart from a User
-- is the `is_anonymous` claim GoTrue puts in their JWT. The restrictive policies that keep
-- Guests out of Friends, Recommendations, Nudges, the Profile, NAS and push, added area by
-- area after this, all ask the same question, so it is asked in one place.
--
-- It lives in `private`, next to the RLS helpers from 0011: a policy calls it as the
-- querying role, so `authenticated` needs EXECUTE, and in `public` that grant would also
-- serve it as /rest/v1/rpc/is_guest. A JWT without the claim (older tokens, or a test that
-- leaves it out) is a User, not a Guest: refusing it would lock Users out the moment the
-- restrictive policies land.
--
-- Security invoker: it reads only the caller's own JWT. It cannot see the caller under
-- `service_role`, which runs with the Edge Function's key, so a function serving many users
-- identifies Guests by auth.users.is_anonymous instead.
--
-- No restrictive policy here: the list functions stay open to Guests, and each refusal
-- comes with its own pgTAP test in a later migration.

create or replace function private.is_guest()
returns boolean
language sql
stable
set search_path = public
as $$
  select coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false);
$$;

revoke execute on function private.is_guest() from public, anon;
grant execute on function private.is_guest() to authenticated, service_role;
