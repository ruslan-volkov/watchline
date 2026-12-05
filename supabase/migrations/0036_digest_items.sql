-- The Daily Digest picked its titles in its edge function, with rules of its own: it sent
-- Paused titles, ignored a Watchlist Series' Premiere, announced any Episode airing today
-- even to a user behind on that Series, and took "today" as the UTC day. GLOSSARY.md says
-- the Digest is the Timeline's « Aujourd'hui », so it now reads the Timeline's rules
-- (private.timeline_items, 0034) and keeps the items dated today in the user's own time
-- zone (private.today, 0025). The edge function no longer reads Watch Entries at all.
--
-- digest_items(p_user) is service-role only, like digest_due_users (0033): a client has
-- timeline_items() for itself and no use for anyone else's. It runs as the caller, so
-- service_role needs execute on private.timeline_items and select on episode_progress (it
-- already selects watch_entries, media, episodes and profiles: 0010, 0023, 0024). Both
-- grants are to service_role alone, so they open nothing to clients; private isn't served
-- by the Data API anyway. Rejected: SECURITY DEFINER, which would skip those grants but
-- run the rules as the owner, a wider role than the one function that needs them.
--
-- private.today raised on a time zone that doesn't exist, which would have stopped the
-- whole Digest run at the first such user, though digest_due_users counts them as due (in
-- Europe/Paris). It now falls back the same way, so "today" and "due" agree. Mark and
-- Unmark, its other callers, raised for those users too, and now work in Paris time.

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

grant execute on function private.timeline_items(uuid) to service_role;
grant select on public.episode_progress to service_role;

create or replace function public.digest_items(p_user uuid)
returns table (
  entry_id uuid,
  media_id uuid,
  tmdb_id integer,
  media_type public.media_type,
  title text,
  poster_path text,
  backdrop_path text,
  kind text,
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
  select t.*
    from private.timeline_items(p_user) t
   where t.date = private.today(p_user);
$$;

revoke execute on function public.digest_items(uuid) from public, anon, authenticated;
grant execute on function public.digest_items(uuid) to service_role;
