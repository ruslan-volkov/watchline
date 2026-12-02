-- A Returning Series (GLOSSARY.md) was only reopened when its user opened the app: Home and
-- the Watchlist each asked TMDB about every Completed Series and wrote the Status back from
-- the client. A user who didn't open the app was never told about the Return, the Daily
-- Digest left the Series out, and the rule lived in client code the database couldn't check.
--
-- Reopen now happens where the news arrives: apply_media_snapshot, the one writer of the
-- copy, reopens in the same transaction every Completed entry of that Media whose Return
-- the new copy dates after the user finished. Whoever triggered the sync (a detail screen,
-- or the nightly and weekly schedule of 0027), the rule is the same and runs once.
--
-- The rule, unchanged from the client's:
-- - "Later" means a Season numbered above every Season the user has Marks in. A user who
--   once set Completed to mean "dropped" left unwatched Episodes in the Season they were
--   on; new Episodes there must not drag the Series back. Season 0 (Specials) is never
--   above anything, so a Special never reopens.
-- - The later Season must have an Episode dated after finished_at: one that aired before
--   the user finished was already there when they called it done, and an undated Season is
--   nothing to come back to yet. An entry with no finished_at (Completed before the date was
--   recorded) compares with the user's today instead.
-- - started_at is kept, finished_at is cleared, the Marks stay. Only Completed reopens:
--   Dropped never does, the user resumes it by Marking.
--
-- Considered: a trigger on episodes. It would fire once per inserted row of a replace and
-- can't tell a refresh from the first copy; doing it at the end of the one writer is a
-- single statement over the Media's entries.

create or replace function public.apply_media_snapshot(p_snapshot jsonb)
returns public.media
language plpgsql
security definer
set search_path = public
as $$
declare
  v_media public.media;
  v_seasons jsonb := coalesce(p_snapshot->'seasons', '[]'::jsonb);
begin
  insert into public.media as m
    (tmdb_id, media_type, title, poster_path, backdrop_path, release_date, run,
     synced_at, sync_error, sync_failed_at)
  values (
    (p_snapshot->>'tmdb_id')::integer,
    (p_snapshot->>'media_type')::public.media_type,
    p_snapshot->>'title',
    p_snapshot->>'poster_path',
    p_snapshot->>'backdrop_path',
    (p_snapshot->>'release_date')::date,
    (p_snapshot->>'run')::public.media_run,
    now(), null, null
  )
  on conflict (tmdb_id, media_type) do update set
    title          = excluded.title,
    poster_path    = excluded.poster_path,
    backdrop_path  = excluded.backdrop_path,
    release_date   = excluded.release_date,
    run            = excluded.run,
    synced_at      = excluded.synced_at,
    sync_error     = null,
    sync_failed_at = null
  returning m.* into v_media;

  -- Episodes go with their Season (on delete cascade).
  delete from public.seasons where media_id = v_media.id;

  insert into public.seasons (media_id, season_number, name)
  select v_media.id, (s->>'season_number')::integer, s->>'name'
    from jsonb_array_elements(v_seasons) as s;

  insert into public.episodes (media_id, season_number, episode_number, title, air_date)
  select v_media.id,
         (s->>'season_number')::integer,
         (e->>'episode_number')::integer,
         e->>'title',
         (e->>'air_date')::date
    from jsonb_array_elements(v_seasons) as s,
         jsonb_array_elements(coalesce(s->'episodes', '[]'::jsonb)) as e;

  -- Reopen every Completed entry whose Return this copy dates after its finish.
  update public.watch_entries w
     set status = 'watching', finished_at = null
   where w.media_id = v_media.id
     and w.status = 'completed'
     and exists (
       select 1 from public.episodes e
        where e.media_id = v_media.id
          and e.season_number > coalesce(
                (select max(p.season_number) from public.episode_progress p
                  where p.entry_id = w.id), 0)
          and e.air_date > coalesce(w.finished_at, private.today(w.user_id))
     );

  return v_media;
end;
$$;

revoke execute on function public.apply_media_snapshot(jsonb) from public, anon, authenticated;
grant execute on function public.apply_media_snapshot(jsonb) to service_role;
