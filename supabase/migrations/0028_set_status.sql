-- Changing a Status by hand was two client writes: an upsert of the entry, then
-- update_entry with the new Status and a date the device worked out in UTC. Nothing kept
-- Status and Progress in step: setting a Series Completed Marked nothing, so the next Mark
-- flipped it back to Watching, and adding a title that was already tracked (an Undo, a
-- recommendation) silently reset its Status and dates.
--
-- set_status(media, status) is the third transition function next to mark_episodes and
-- unmark_episodes (0025), keyed by media id, one transaction, same result shape. It creates
-- the entry when the Media isn't tracked and follows the date rules of 0025:
-- - started_at is set the first time the entry starts (Watching, or straight to
--   Completed) and never overwritten;
-- - finished_at is set when the entry becomes Completed and cleared when it leaves;
-- - setting the Status it already has changes nothing.
-- Setting a Series Completed Marks every numbered Episode the copy lists that isn't Marked
-- yet, so Status and Progress agree. It is only possible once every one of them has Aired
-- in the user's timezone; otherwise it fails with not_all_aired, listing the Episodes that
-- haven't. A copy that lists no numbered Episode has nothing that Aired.
--
-- Adding is its own function, track_media: it creates the entry with the chosen Status as
-- set_status would, and returns an entry that already exists untouched, so the caller sees
-- the Status it kept. Rejected: an "only if untracked" flag on set_status, which would mix
-- two intents in one signature.
--
-- update_entry (0021) is narrowed to Rating, notes and Paused. It refuses `status`,
-- `started_at` and `finished_at` with status_not_editable, so the app's edit path can no
-- longer go around the rules above.
--
-- All of these run as the caller (security invoker): the policies of 0001/0011 still
-- decide whose entry and Marks they touch, and the table grants of 0010 are unchanged.
-- A client can therefore still write watch_entries and episode_progress directly through
-- the Data API; closing that would need security definer functions, which the spec
-- doesn't ask for.

-- ============ Set Status ============
create or replace function public.set_status(p_media_id uuid, p_status public.watch_status)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_today date := private.today();
  v_media public.media;
  v_unaired jsonb;
  v_entry public.watch_entries;
  v_previous public.watch_status;
begin
  select * into v_media from public.media m where m.id = p_media_id;
  if not found then
    raise exception 'not_synced' using errcode = 'P0001';
  end if;

  -- Lock the entry, so two quick taps are applied one after the other.
  select * into v_entry from public.watch_entries e
   where e.user_id = v_user and e.media_id = p_media_id
   for update;
  if found and v_entry.status = p_status then
    -- Nothing moves; still bumps updated_at, which orders the user's list.
    update public.watch_entries e set status = e.status where e.id = v_entry.id;
    return private.entry_result(v_entry.id, v_entry.status);
  end if;

  -- A Series is Completed once every numbered Episode the copy lists is Marked, so
  -- Completed by hand needs each of them to have Aired.
  if p_status = 'completed' and v_media.media_type = 'tv' then
    if v_media.synced_at is null then
      raise exception 'not_synced' using errcode = 'P0001';
    end if;
    select coalesce(jsonb_agg(jsonb_build_object(
             'season_number', ep.season_number, 'episode_number', ep.episode_number)), '[]')
      into v_unaired
      from public.episodes ep
     where ep.media_id = p_media_id and ep.season_number > 0
       and (ep.air_date is null or ep.air_date > v_today);
    if v_unaired <> '[]'::jsonb or not exists (
      select 1 from public.episodes ep where ep.media_id = p_media_id and ep.season_number > 0
    ) then
      raise exception 'not_all_aired'
        using errcode = 'P0001', detail = private.episode_list(v_unaired);
    end if;
  end if;

  if v_entry.id is not null then
    v_previous := v_entry.status;
  else
    insert into public.watch_entries (user_id, media_id, status)
    values (v_user, p_media_id, p_status)
    on conflict (user_id, media_id) do nothing;
    select * into v_entry from public.watch_entries e
     where e.user_id = v_user and e.media_id = p_media_id
     for update;
    v_previous := null;
  end if;

  if p_status = 'completed' and v_media.media_type = 'tv' then
    insert into public.episode_progress (entry_id, season_number, episode_number, watched_at)
    select v_entry.id, ep.season_number, ep.episode_number, v_today
      from public.episodes ep
     where ep.media_id = p_media_id and ep.season_number > 0
    on conflict (entry_id, season_number, episode_number) do nothing;
  end if;

  update public.watch_entries e
     set status = p_status,
         started_at = case when p_status in ('watching', 'completed')
                           then coalesce(e.started_at, v_today) else e.started_at end,
         finished_at = case when p_status = 'completed' then v_today else null end
   where e.id = v_entry.id;

  return private.entry_result(v_entry.id, v_previous);
end;
$$;

revoke execute on function public.set_status(uuid, public.watch_status) from public, anon;
grant execute on function public.set_status(uuid, public.watch_status) to authenticated;

-- ============ Add ============
-- Tracks a Media at the chosen Status, as set_status would. A Media already tracked is
-- returned as it is, with its own Status as the Status before, so an Undo or a second
-- "add" from another screen never resets a Status, its dates or its Marks.
create or replace function public.track_media(p_media_id uuid, p_status public.watch_status)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_entry public.watch_entries;
begin
  select * into v_entry from public.watch_entries e
   where e.user_id = auth.uid() and e.media_id = p_media_id;
  if found then
    return private.entry_result(v_entry.id, v_entry.status);
  end if;
  return public.set_status(p_media_id, p_status);
end;
$$;

revoke execute on function public.track_media(uuid, public.watch_status) from public, anon;
grant execute on function public.track_media(uuid, public.watch_status) to authenticated;

-- ============ update_entry: Rating, notes and Paused only ============
create or replace function public.update_entry(p_entry_id uuid, p_patch jsonb)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_refused jsonb;
begin
  -- The Status and its dates only move through set_status, mark_episodes and
  -- unmark_episodes.
  select jsonb_agg(k order by k) into v_refused
    from jsonb_object_keys(p_patch) k
   where k in ('status', 'started_at', 'finished_at');
  if v_refused is not null then
    raise exception 'status_not_editable' using errcode = 'P0001', detail = v_refused::text;
  end if;

  -- Updates the row even when the patch only carries notes, so the
  -- watch_entries_set_updated_at trigger bumps updated_at.
  update public.watch_entries e set
    rating  = case when p_patch ? 'rating' then (p_patch ->> 'rating')::numeric else e.rating end,
    snoozed = case when p_patch ? 'snoozed' then (p_patch ->> 'snoozed')::boolean else e.snoozed end
  where e.id = p_entry_id;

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
