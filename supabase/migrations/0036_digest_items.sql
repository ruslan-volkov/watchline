-- The Daily Digest picked its titles in its edge function, with rules of its own: it sent
-- Paused titles, ignored a Watchlist Series' Premiere, announced any Episode airing today
-- even to a user behind on that Series, and took "today" as the UTC day. GLOSSARY.md says
-- the Digest is the Timeline's « Aujourd'hui », so it now reads the Timeline's rules
-- (private.timeline_items, 0034) and keeps the items dated today in each user's own time
-- zone (private.today, 0035). The edge function no longer reads Watch Entries at all.
--
-- digest_items(p_users) takes a page of users (digest_due_users, 0033) and answers for all
-- of them at once, each row carrying its user_id, so the Digest makes one call per page
-- rather than one per user. Rejected: one call per user, which is a read in a loop.
--
-- It is service-role only, like digest_due_users: a client has timeline_items() for itself
-- and no use for anyone else's. It runs as the caller, so service_role needs execute on
-- private.timeline_items and select on episode_progress (it already selects watch_entries,
-- media, episodes and profiles: 0010, 0023, 0024). Both grants are to service_role alone,
-- so they open nothing to clients; private isn't served by the Data API anyway. Rejected:
-- SECURITY DEFINER, which would skip those grants but run the rules as the owner, a wider
-- role than the one function that needs them.

grant execute on function private.timeline_items(uuid) to service_role;
grant select on public.episode_progress to service_role;

create or replace function public.digest_items(p_users uuid[])
returns table (
  user_id uuid,
  entry_id uuid,
  media_id uuid,
  tmdb_id integer,
  media_type public.media_type,
  title text,
  poster_path text,
  backdrop_path text,
  kind public.timeline_item_kind,
  date date,
  season_number integer,
  episode_number integer,
  episode_title text
)
language sql
security invoker
set search_path = public
stable
as $$
  select u.id, t.*
    from unnest(p_users) as u(id)
    cross join lateral private.timeline_items(u.id) t
   where t.date = private.today(u.id);
$$;

revoke execute on function public.digest_items(uuid[]) from public, anon, authenticated;
grant execute on function public.digest_items(uuid[]) to service_role;
