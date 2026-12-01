-- `media` was a cache that each client filled the first time someone tracked a title, and
-- nobody ever refreshed. Release Dates went stale, and since any signed-in user could
-- insert the row, one user could store wrong values that every other user then saw.
--
-- `media` becomes Watchline's server-side copy of the Catalogue. Only the sync-media Edge
-- Function writes it, by fetching the Media from the Catalogue and handing the whole
-- snapshot to apply_media_snapshot. Clients keep SELECT and lose INSERT.
--
-- The copy stays in `media` rather than a new table: watch_entries and recommendations
-- already point at media.id, and every screen embeds it, so a separate table would only
-- add a join. A Series' Seasons and Episodes get their own tables later (#61);
-- apply_media_snapshot is the one writer, so it will grow to replace them in the same call.
--
-- Two service-role functions rather than service_role DML on the table:
-- - apply_media_snapshot upserts by Catalogue reference and is safe to repeat. It takes
--   jsonb so the same signature can carry Seasons later without a new overload.
-- - record_media_sync_failure keeps the previous copy and stores the error and when it
--   happened. It never creates a row: a Media the Catalogue never answered for has no copy.
-- Both are SECURITY DEFINER so service_role needs only SELECT on media (daily-digest and
-- recommend-media read it; sync-media reads it to judge freshness).
--
-- A Movie has no Run (GLOSSARY.md), so `run` is null for Movies. A row from before this
-- migration has a null synced_at, which the sync treats as infinitely old.

create type public.media_run as enum ('unreleased', 'running', 'ended', 'canceled');

alter table public.media
  add column run public.media_run,
  add column synced_at timestamptz,
  add column sync_error text,
  add column sync_failed_at timestamptz;

-- ============ Clients read, nobody writes the table directly ============
drop policy if exists "media_insert_authenticated" on public.media;

-- The hosted project grants more than 0010 declares (see 0015, 0016), so start from nothing.
revoke all on public.media from anon, authenticated, service_role;
grant select on public.media to authenticated;
-- daily-digest (entry embed), recommend-media (title), sync-media (freshness).
grant select on public.media to service_role;

-- ============ The sync's writers ============
create or replace function public.apply_media_snapshot(p_snapshot jsonb)
returns public.media
language sql
security definer
set search_path = public
as $$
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
  returning m.*;
$$;

revoke execute on function public.apply_media_snapshot(jsonb) from public, anon, authenticated;
grant execute on function public.apply_media_snapshot(jsonb) to service_role;

create or replace function public.record_media_sync_failure(
  p_tmdb_id integer, p_media_type public.media_type, p_error text)
returns public.media
language sql
security definer
set search_path = public
as $$
  update public.media
     set sync_error = p_error, sync_failed_at = now()
   where tmdb_id = p_tmdb_id and media_type = p_media_type
  returning *;
$$;

revoke execute on function public.record_media_sync_failure(integer, public.media_type, text)
  from public, anon, authenticated;
grant execute on function public.record_media_sync_failure(integer, public.media_type, text)
  to service_role;
