-- The copy of the Catalogue (0023) knew a Series only at the Media level. Each screen still
-- fetched its Seasons from TMDB on the client, where a Season that failed to load became an
-- empty Season (and could make a Series look finished), an Episode with no Air Date counted
-- as Aired on one screen and not on another, and the database had nothing to check a Mark
-- against.
--
-- A Series' Seasons and Episodes now live in the copy, next to its Media row:
-- - `seasons` keyed by (media_id, season_number), `episodes` by (media_id, season_number,
--   episode_number), with a composite foreign key so PostgREST can embed
--   media -> seasons -> episodes in one read.
-- - Season 0 holds the Specials. `is_special` is derived from the number rather than taken
--   from the snapshot, so the flag can't disagree with the Season it is on.
-- - No foreign key from episode_progress (the Marks) to episodes: a Mark on an Episode the
--   Catalogue stops listing is kept, it just stops counting (GLOSSARY.md, Progress).
--
-- apply_media_snapshot stays the only writer, same signature: it now reads `seasons` from
-- the snapshot and replaces the Series' Seasons and Episodes in the same transaction as the
-- Media row, so a reader sees the old copy or the new one, never a mix. Replacing (delete
-- then insert) rather than merging is what makes a Season or Episode the Catalogue dropped
-- go away, and it is safe to repeat. A snapshot with no `seasons` key is a Media with none,
-- which is what a Movie is. The sync only applies complete snapshots: when any Season fails
-- to load, the whole fetch fails and record_media_sync_failure keeps all of this as it was.

create table public.seasons (
  media_id uuid not null references public.media (id) on delete cascade,
  season_number integer not null check (season_number >= 0),
  name text not null,
  is_special boolean generated always as (season_number = 0) stored,
  primary key (media_id, season_number)
);

create table public.episodes (
  media_id uuid not null,
  season_number integer not null,
  episode_number integer not null check (episode_number >= 0),
  title text not null,
  air_date date,
  primary key (media_id, season_number, episode_number),
  foreign key (media_id, season_number)
    references public.seasons (media_id, season_number) on delete cascade
);

-- ============ Clients read, nobody writes the tables directly ============
alter table public.seasons enable row level security;
alter table public.episodes enable row level security;

create policy "seasons_select_authenticated" on public.seasons
  for select to authenticated using (true);
create policy "episodes_select_authenticated" on public.episodes
  for select to authenticated using (true);

revoke all on public.seasons from anon, authenticated, service_role;
revoke all on public.episodes from anon, authenticated, service_role;
grant select on public.seasons to authenticated;
grant select on public.episodes to authenticated;
-- daily-digest and the scheduled sync read the copy; sync-media writes it only through
-- apply_media_snapshot.
grant select on public.seasons to service_role;
grant select on public.episodes to service_role;

-- ============ The sync's writer, now with Seasons ============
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

  return v_media;
end;
$$;

revoke execute on function public.apply_media_snapshot(jsonb) from public, anon, authenticated;
grant execute on function public.apply_media_snapshot(jsonb) to service_role;
