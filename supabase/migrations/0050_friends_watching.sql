-- The « Regarde … » line on the Friends list shows each Friend's latest Watching title.
-- The app read every Watching entry of every Friend and kept the latest one per Friend in
-- memory, so the read grew with every Friend's library, and the Data API cut it at
-- max_rows (1000) without saying so: past that, a Friend's line could vanish or show an
-- older title. This function answers with at most one row per Friend.
--
-- security invoker, so the read rules on watch_entries still decide what comes back:
-- only accepted Friends who share their Activity, never Paused entries (0037), and a
-- Guest reads no one's (0042). The join on friendships, under its own read rules, keeps
-- the answer to the caller's accepted Friends, not their own entries. A security definer
-- function would have to restate every one of those rules and keep them in step.
--
-- It names its columns, the ones fetchActivity names (docs/adr/0011), so a column added
-- to watch_entries or media later does not reach Friends until someone adds it here.
-- Rejected: a view, for the reason 0020 gives (privacy resting on callers picking the
-- right relation).
--
-- Ties on last_activity_at go to the greatest entry id. The app kept whichever row of a
-- tie the unordered read happened to return first; a fixed rule keeps the line from
-- flipping between two titles on a refresh.

create or replace function public.friends_watching()
returns table (
  id uuid,
  user_id uuid,
  status public.watch_status,
  rating numeric,
  last_activity_at timestamptz,
  tmdb_id integer,
  media_type public.media_type,
  title text,
  poster_path text
)
language sql
security invoker
set search_path = public
stable
as $$
  select distinct on (e.user_id)
         e.id, e.user_id, e.status, e.rating, e.last_activity_at,
         m.tmdb_id, m.media_type, m.title, m.poster_path
    from public.watch_entries e
    join public.media m on m.id = e.media_id
   where e.status = 'watching'
     and exists (
       select 1 from public.friendships f
        where f.status = 'accepted'
          and ((f.user_id = auth.uid() and f.friend_id = e.user_id)
            or (f.friend_id = auth.uid() and f.user_id = e.user_id))
     )
   order by e.user_id, e.last_activity_at desc, e.id desc;
$$;

revoke execute on function public.friends_watching() from public, anon;
grant execute on function public.friends_watching() to authenticated;
