-- The Daily Digest's edge function decided who was due by reading every profile and every
-- device in single reads, each capped at 1000 rows by the Data API. Past 1000 users, some
-- silently got no Digest. The database now answers "who is due this hour?", one page at a
-- time, so no read on the Digest's path is ever unbounded.
--
-- Due means: the Digest switch on, at least one device, and the user's local hour now equal
-- to their digest_time's hour. The device check is here so the function never reads
-- Titles for a user the Digest can't reach; notify() still asks push_recipients when
-- sending. "Now" is private.today()'s clock (0025): app.now when a test pins it, else
-- now(). A missing or unknown time zone counts as Europe/Paris, as the TypeScript did.
-- pg_timezone_names is joined once rather than letting `at time zone` raise on a bad zone.
--
-- Paged by keyset on the user's id (after, page_size) rather than OFFSET or the API's
-- Range header: a page is a cheap index range, and the edge function's loop needs no
-- count. Rejected: returning everyone and relying on the 1000-row cap, which is the bug.
--
-- SECURITY DEFINER so service_role needs no new grants on profiles and push_tokens;
-- service-role only, like push_recipients (0022): clients have no use for it.

create or replace function public.digest_due_users(after uuid default null, page_size integer default 500)
returns table (user_id uuid)
language sql
security definer
set search_path = public
stable
as $$
  with clock as (
    select coalesce(nullif(current_setting('app.now', true), '')::timestamptz, now()) as at
  )
  select p.id
    from public.profiles p
    left join pg_catalog.pg_timezone_names z on z.name = p.timezone
    cross join clock
   where p.digest_enabled
     and (after is null or p.id > after)
     and extract(hour from clock.at at time zone coalesce(z.name, 'Europe/Paris'))
         = extract(hour from p.digest_time)
     and exists (select 1 from public.push_tokens t where t.user_id = p.id)
   order by p.id
   limit page_size;
$$;

revoke execute on function public.digest_due_users(uuid, integer) from public, anon, authenticated;
grant execute on function public.digest_due_users(uuid, integer) to service_role;
