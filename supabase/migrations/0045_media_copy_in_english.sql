-- The Catalogue copy held every text in French only, so lists, the Timeline and
-- Notifications could never be shown to a User whose Language is English (spec #164,
-- ADR 0012). The copy now holds each text a person reads in French and in English.
--
-- Expand, don't rename. The French stays in the columns every reader already reads
-- (media.title, seasons.name, episodes.title), so the Timeline, the Daily Digest,
-- Recommendations and Notifications keep working and stay French. The English goes beside
-- it in `_en` columns. Renaming the French ones to `_fr` was rejected for this change: it
-- would rewrite every one of those readers at once, while nothing reads English yet.
--
-- Added:
-- - media.title_en, seasons.name_en, episodes.title_en: the English beside the French.
-- - media.overview, media.overview_en: the Media's overview, which the copy never stored
--   (the apps read it from TMDB); the web reads it from the copy later.
-- - media.original_title: the title in the Media's own language, the last resort when
--   neither Language has a title.
-- The columns are nullable: a copy has them from its first sync after this migration. A
-- missing translation is filled by sync-media before it writes (the other Language, then
-- the original title, then for a Season or Episode its generic name), so a synced copy has
-- every title and name in both Languages; only an overview neither Language has is null.
--
-- Back-fill by re-sync, not by SQL: the English exists only in the Catalogue. A copy with
-- no English is marked never synced (synced_at null, which the sync already reads as
-- infinitely old), and nothing else on it changes. The nightly run (0027) picks those
-- first among tracked Media, and a details screen re-syncs any other one on open.
-- docs/deployment.md says how to start the re-sync by hand and check it finished. No
-- trigger is on media, seasons or episodes, so the update moves nothing else.
--
-- No grant changes. `authenticated` and service_role hold table-level SELECT on all three
-- tables (0023, 0024), so the new columns are readable as the old ones are, and nobody but
-- apply_media_snapshot writes them. Guests read the copy like any signed-in user (it is
-- Catalogue data, not a User's).
--
-- `if not exists` lets the back-fill's pgTAP test replay this file over an existing copy.
-- apply_media_snapshot is 0026's with the new keys; `create or replace` keeps its grants.

alter table public.media
  add column if not exists title_en text,
  add column if not exists original_title text,
  add column if not exists overview text,
  add column if not exists overview_en text;

alter table public.seasons add column if not exists name_en text;
alter table public.episodes add column if not exists title_en text;

update public.media set synced_at = null where title_en is null and synced_at is not null;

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
    (tmdb_id, media_type, title, title_en, original_title, overview, overview_en,
     poster_path, backdrop_path, release_date, run, synced_at, sync_error, sync_failed_at)
  values (
    (p_snapshot->>'tmdb_id')::integer,
    (p_snapshot->>'media_type')::public.media_type,
    p_snapshot->>'title',
    p_snapshot->>'title_en',
    p_snapshot->>'original_title',
    p_snapshot->>'overview',
    p_snapshot->>'overview_en',
    p_snapshot->>'poster_path',
    p_snapshot->>'backdrop_path',
    (p_snapshot->>'release_date')::date,
    (p_snapshot->>'run')::public.media_run,
    now(), null, null
  )
  on conflict (tmdb_id, media_type) do update set
    title          = excluded.title,
    title_en       = excluded.title_en,
    original_title = excluded.original_title,
    overview       = excluded.overview,
    overview_en    = excluded.overview_en,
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

  insert into public.seasons (media_id, season_number, name, name_en)
  select v_media.id, (s->>'season_number')::integer, s->>'name', s->>'name_en'
    from jsonb_array_elements(v_seasons) as s;

  insert into public.episodes
    (media_id, season_number, episode_number, title, title_en, air_date)
  select v_media.id,
         (s->>'season_number')::integer,
         (e->>'episode_number')::integer,
         e->>'title',
         e->>'title_en',
         (e->>'air_date')::date
    from jsonb_array_elements(v_seasons) as s,
         jsonb_array_elements(coalesce(s->'episodes', '[]'::jsonb)) as e;

  -- Reopen every Completed entry whose Return this copy dates after its finish (0026).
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
