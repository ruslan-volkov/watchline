-- The flag that sets a Watch Entry aside was called `snoozed` in the database and the code,
-- and Paused (« En pause ») everywhere a person reads it: the glossary, the UI, the route.
-- It is now `paused` everywhere, so one word names one thing (GLOSSARY.md: Paused).
--
-- What follows the rename by itself: the index, renamed too for its name's sake, and the
-- two read policies of 0037 (watch_entries and episode_progress), which Postgres stores
-- parsed and so keep pointing at the column under its new name. Column grants work the
-- same way.
--
-- What doesn't: function bodies are stored as text, so the two that read the column are
-- replaced with the same bodies under the new name. update_entry from 0031,
-- private.timeline_items from 0034. `create or replace` keeps their grants; they are
-- repeated so the file says what the API can do.
--
-- Builds already installed send `{"snoozed": …}` to update_entry, which ignores keys it
-- doesn't know. Pause and un-Pause on those builds would quietly do nothing, so the old key
-- is refused with `snoozed_is_now_paused` instead and the app shows its error. They also
-- read `snoozed`, which is now missing, so they show Paused entries as active until
-- they're updated. Rejected: accepting both keys for a while, and a read alias for the old
-- name; both keep the second word alive with no date to remove it.

alter table public.watch_entries rename column snoozed to paused;
alter index public.idx_watch_entries_snoozed rename to idx_watch_entries_paused;

-- ============ update_entry: Rating, notes and Paused (body from 0031) ============
create or replace function public.update_entry(p_entry_id uuid, p_patch jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_refused jsonb;
begin
  if v_user is null then
    raise exception 'not_signed_in' using errcode = '42501';
  end if;

  -- The Status and its dates only move through set_status, mark_episodes and
  -- unmark_episodes.
  select jsonb_agg(k order by k) into v_refused
    from jsonb_object_keys(p_patch) k
   where k in ('status', 'started_at', 'finished_at');
  if v_refused is not null then
    raise exception 'status_not_editable' using errcode = 'P0001', detail = v_refused::text;
  end if;

  if p_patch ? 'snoozed' then
    raise exception 'snoozed_is_now_paused' using errcode = 'P0001';
  end if;

  -- Updates the row even when the patch only carries notes, so the
  -- watch_entries_set_updated_at trigger bumps updated_at. Only the caller's own entry:
  -- someone else's is "not found", and its notes are never written.
  update public.watch_entries e set
    rating  = case when p_patch ? 'rating' then (p_patch ->> 'rating')::numeric else e.rating end,
    paused = case when p_patch ? 'paused' then (p_patch ->> 'paused')::boolean else e.paused end
  where e.id = p_entry_id and e.user_id = v_user;

  if not found then
    raise exception 'watch entry % not found', p_entry_id using errcode = 'P0002';
  end if;

  if p_patch ? 'notes' then
    insert into public.watch_entry_notes (entry_id, notes)
    values (p_entry_id, p_patch ->> 'notes')
    on conflict (entry_id) do update set notes = excluded.notes;
  end if;
end;
$$;

revoke execute on function public.update_entry(uuid, jsonb) from public, anon;
grant execute on function public.update_entry(uuid, jsonb) to authenticated;

-- ============ timeline_items: the rules (body from 0034) ============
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
   where e.user_id = p_user_id and e.status = 'plan_to_watch' and not e.paused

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
   where e.user_id = p_user_id and e.status = 'watching' and not e.paused
     and m.media_type = 'tv'
     and (nx.season_number is not null or m.run in ('running', 'unreleased'));
$$;

revoke execute on function private.timeline_items(uuid) from public, anon;
grant execute on function private.timeline_items(uuid) to authenticated;
