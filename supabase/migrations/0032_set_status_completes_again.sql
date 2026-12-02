-- set_status (0028, 0031) treats setting the Status an entry already has as a no-op. For a
-- Completed Series that is wrong: Completed means every numbered Episode the copy lists is
-- Marked, and the copy can list a new Episode in a Season the user has already finished
-- (Reopen, 0026, only moves a Completed entry for a later Season). The Series then stays
-- Completed with an Episode not Marked, and « Vu » on the detail screen did nothing.
--
-- So Completed on a Completed Series runs the same steps as Completed from any other
-- Status: every numbered Episode must have Aired (not_all_aired otherwise), and each one
-- not yet Marked is Marked today. It keeps its dates: started_at was already set, and
-- finished_at stays the day it first became Completed. Every other same-Status call stays a
-- no-op, and previous_status is still the entry's own Status.
--
-- Rejected: Marking the new Episodes from apply_media_snapshot. A Mark records that the
-- user watched an Episode; the Catalogue listing one says nothing about that.
-- Signature, grants and security definer are unchanged from 0031.

create or replace function public.set_status(p_media_id uuid, p_status public.watch_status)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_today date := private.today();
  v_media public.media;
  v_unaired jsonb;
  v_entry public.watch_entries;
  v_previous public.watch_status;
  v_completes_series boolean;
begin
  if v_user is null then
    raise exception 'not_signed_in' using errcode = '42501';
  end if;

  select * into v_media from public.media m where m.id = p_media_id;
  if not found then
    raise exception 'not_synced' using errcode = 'P0001';
  end if;
  v_completes_series := p_status = 'completed' and v_media.media_type = 'tv';

  -- Lock the entry, so two quick taps are applied one after the other.
  select * into v_entry from public.watch_entries e
   where e.user_id = v_user and e.media_id = p_media_id
   for update;
  if found and v_entry.status = p_status and not v_completes_series then
    -- Nothing moves; still bumps updated_at, which orders the user's list.
    update public.watch_entries e set status = e.status where e.id = v_entry.id;
    return private.entry_result(v_entry.id, v_entry.status);
  end if;

  -- A Series is Completed once every numbered Episode the copy lists is Marked, so
  -- Completed by hand needs each of them to have Aired.
  if v_completes_series then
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

  if v_completes_series then
    insert into public.episode_progress (entry_id, season_number, episode_number, watched_at)
    select v_entry.id, ep.season_number, ep.episode_number, v_today
      from public.episodes ep
     where ep.media_id = p_media_id and ep.season_number > 0
    on conflict (entry_id, season_number, episode_number) do nothing;
  end if;

  -- Dropped touches neither date; Completed again keeps the day it was first finished.
  update public.watch_entries e
     set status = p_status,
         started_at = case when p_status in ('watching', 'completed')
                           then coalesce(e.started_at, v_today) else e.started_at end,
         finished_at = case when p_status = 'completed' and v_previous = 'completed'
                              then e.finished_at
                            when p_status = 'completed' then v_today
                            when p_status = 'dropped' then e.finished_at
                            else null end
   where e.id = v_entry.id;

  return private.entry_result(v_entry.id, v_previous);
end;
$$;

revoke execute on function public.set_status(uuid, public.watch_status) from public, anon;
grant execute on function public.set_status(uuid, public.watch_status) to authenticated;
