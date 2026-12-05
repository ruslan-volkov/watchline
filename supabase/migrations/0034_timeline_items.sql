-- What's coming up for a user was decided twice: on the phone, where Home built the
-- Timeline, Catch-up and the undated shelf from the Watch Entries, and again in the Daily
-- Digest's edge function, with different rules (the Digest sent Paused titles, ignored a
-- Watchlist Series' Premiere and announced any Episode airing today, even to a user five
-- behind). The rules now live once, here, next to the Catalogue copy (0023, 0024) and the
-- Marks, and both read them.
--
-- timeline_items() returns one row per item for the signed-in user (GLOSSARY.md: Timeline,
-- Next Episode, Paused):
-- - kind `release`: a Plan to Watch Movie, at its Release Date.
-- - kind `premiere`: a Plan to Watch Series, at its Premiere (the Media's release_date).
-- - kind `episode`: a Watching Series, at its Next Episode only: the first numbered Episode
--   after the furthest one Marked, Aired or not. Skipped Episodes don't come back; Specials
--   and Marks on Episodes the copy no longer lists don't count. This is the same rule as
--   the phone's seriesProgress, which stays so a Mark shows before the server replies.
--   A Series caught up while still Running or Unreleased is an undated item with no
--   Episode (« à jour »), as the phone did; caught up on an Ended one is nothing.
-- - `date` is null when the date isn't announced. Paused, Completed and Dropped entries
--   are left out; a Returning Series is back in Watching (0026), so its new Season's first
--   Episode is its Next Episode.
-- - No date range: every item comes back, and the phone splits them into the Timeline's
--   groups, Catch-up and the undated shelf.
--
-- Each row carries the Media fields the lists show, so one read draws them. The kind is an
-- enum, so the phone and the Digest compare against the generated type, not a literal.
--
-- The rules sit in private.timeline_items(p_user), run as the caller: through the public
-- function a signed-in user only ever passes their own id, and the policies still decide
-- what they can read. The Digest (as service_role) can build on the private one for any
-- user. Rejected: a view, which can't take the user and would hand friends' entries to
-- anyone the policies let read them.

create type public.timeline_item_kind as enum ('release', 'premiere', 'episode');

create or replace function private.timeline_items(p_user_id uuid)
returns table (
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
  -- The Watchlist: a Movie's Release Date, a Series' Premiere.
  select e.id, m.id, m.tmdb_id, m.media_type, m.title, m.poster_path, m.backdrop_path,
         (case m.media_type when 'movie' then 'release' else 'premiere' end)
           ::public.timeline_item_kind,
         m.release_date, null::integer, null::integer, null::text
    from public.watch_entries e
    join public.media m on m.id = e.media_id
   where e.user_id = p_user_id and e.status = 'plan_to_watch' and not e.snoozed

  union all

  -- A Series being Watched: its Next Episode.
  select e.id, m.id, m.tmdb_id, m.media_type, m.title, m.poster_path, m.backdrop_path,
         'episode'::public.timeline_item_kind, nx.air_date,
         nx.season_number, nx.episode_number, nx.title
    from public.watch_entries e
    join public.media m on m.id = e.media_id
    -- The furthest Marked numbered Episode the copy lists.
    left join lateral (
      select p.season_number, p.episode_number
        from public.episode_progress p
        join public.episodes ep
          on ep.media_id = e.media_id
         and ep.season_number = p.season_number and ep.episode_number = p.episode_number
       where p.entry_id = e.id and p.season_number > 0
       order by p.season_number desc, p.episode_number desc
       limit 1
    ) furthest on true
    left join lateral (
      select ep.season_number, ep.episode_number, ep.title, ep.air_date
        from public.episodes ep
       where ep.media_id = e.media_id and ep.season_number > 0
         and (ep.season_number, ep.episode_number)
             > (coalesce(furthest.season_number, 0), coalesce(furthest.episode_number, -1))
       order by ep.season_number, ep.episode_number
       limit 1
    ) nx on true
   where e.user_id = p_user_id and e.status = 'watching' and not e.snoozed
     and m.media_type = 'tv'
     and (nx.season_number is not null or m.run in ('running', 'unreleased'));
$$;

revoke execute on function private.timeline_items(uuid) from public, anon;
grant execute on function private.timeline_items(uuid) to authenticated;

create or replace function public.timeline_items()
returns table (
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
  select * from private.timeline_items(auth.uid());
$$;

revoke execute on function public.timeline_items() from public, anon;
grant execute on function public.timeline_items() to authenticated;
