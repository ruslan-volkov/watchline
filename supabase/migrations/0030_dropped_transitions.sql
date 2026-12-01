-- Dropped (0029) is a Status like the others, with its own date rule: dropping touches
-- neither started_at nor finished_at, so a Series dropped after it was Completed still says
-- when it was finished. Leaving Dropped follows the rule of the Status it goes to.
--
-- set_status: the only change is the Dropped branch for finished_at (started_at was
-- already kept for every Status but Watching and Completed).
--
-- mark_episodes: a Mark already moved anything but Completed to Watching, Dropped
-- included. What it didn't do is clear finished_at on the way, which only mattered once
-- Dropped could keep one: a Watching entry with a finished_at would claim a finish that the
-- user took back by resuming, and the day it was finished is the day it *became* Completed
-- (GLOSSARY.md), which a later Mark sets again. So a Mark that leaves the entry Watching
-- now clears finished_at. Rejected: keeping it, which would make the old finish date
-- reappear unexplained on an entry that is no longer finished.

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

  -- Dropped touches neither date.
  update public.watch_entries e
     set status = p_status,
         started_at = case when p_status in ('watching', 'completed')
                           then coalesce(e.started_at, v_today) else e.started_at end,
         finished_at = case when p_status = 'completed' then v_today
                            when p_status = 'dropped' then e.finished_at
                            else null end
   where e.id = v_entry.id;

  return private.entry_result(v_entry.id, v_previous);
end;
$$;

revoke execute on function public.set_status(uuid, public.watch_status) from public, anon;
grant execute on function public.set_status(uuid, public.watch_status) to authenticated;

-- ============ Mark ============
create or replace function public.mark_episodes(p_media_id uuid, p_episodes jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_today date := private.today();
  v_refused jsonb;
  v_entry public.watch_entries;
  v_previous public.watch_status;
begin
  if not exists (
    select 1 from public.media m where m.id = p_media_id and m.synced_at is not null
  ) then
    raise exception 'not_synced' using errcode = 'P0001';
  end if;

  select jsonb_agg(jsonb_build_object(
           'season_number', r.season_number, 'episode_number', r.episode_number))
    into v_refused
    from private.episode_refs(p_episodes) r
   where not exists (
     select 1 from public.episodes ep
      where ep.media_id = p_media_id
        and ep.season_number = r.season_number and ep.episode_number = r.episode_number);
  if v_refused is not null then
    raise exception 'not_in_catalogue'
      using errcode = 'P0001', detail = private.episode_list(v_refused);
  end if;

  -- An Episode with no Air Date hasn't Aired.
  select jsonb_agg(jsonb_build_object(
           'season_number', r.season_number, 'episode_number', r.episode_number))
    into v_refused
    from private.episode_refs(p_episodes) r
    join public.episodes ep
      on ep.media_id = p_media_id
     and ep.season_number = r.season_number and ep.episode_number = r.episode_number
   where ep.air_date is null or ep.air_date > v_today;
  if v_refused is not null then
    raise exception 'not_aired'
      using errcode = 'P0001', detail = private.episode_list(v_refused);
  end if;

  -- Lock the entry, so two quick taps are applied one after the other.
  select * into v_entry from public.watch_entries e
   where e.user_id = v_user and e.media_id = p_media_id
   for update;
  if found then
    v_previous := v_entry.status;
  else
    insert into public.watch_entries (user_id, media_id, status)
    values (v_user, p_media_id, 'watching')
    on conflict (user_id, media_id) do nothing;
    select * into v_entry from public.watch_entries e
     where e.user_id = v_user and e.media_id = p_media_id
     for update;
    v_previous := null;
  end if;

  insert into public.episode_progress (entry_id, season_number, episode_number, watched_at)
  select v_entry.id, r.season_number, r.episode_number, v_today
    from private.episode_refs(p_episodes) r
  on conflict (entry_id, season_number, episode_number) do nothing;

  -- Never out of Completed. Anything else (untracked, Plan to Watch, Watching, Dropped)
  -- has now started: Watching, or Completed once every numbered Episode is Marked. A first
  -- start sets started_at, even straight to Completed.
  if v_entry.status = 'completed' then
    -- Still bumps updated_at, which orders the user's list.
    update public.watch_entries e set status = e.status where e.id = v_entry.id;
  elsif private.all_episodes_marked(v_entry.id, p_media_id) then
    update public.watch_entries e
       set status = 'completed',
           started_at = coalesce(e.started_at, v_today),
           finished_at = v_today
     where e.id = v_entry.id;
  else
    -- Resuming a Dropped entry that was once Completed drops its old finish.
    update public.watch_entries e
       set status = 'watching',
           started_at = coalesce(e.started_at, v_today),
           finished_at = null
     where e.id = v_entry.id;
  end if;

  return private.entry_result(v_entry.id, v_previous);
end;
$$;

revoke execute on function public.mark_episodes(uuid, jsonb) from public, anon;
grant execute on function public.mark_episodes(uuid, jsonb) to authenticated;
