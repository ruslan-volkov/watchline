-- 0025, 0028 and 0030 put every Status change, date and Mark behind the transition
-- functions (mark_episodes, unmark_episodes, set_status, track_media) and narrowed
-- update_entry to Rating, notes and Paused. But they ran as the caller (security invoker),
-- so signed-in users kept the table grants of 0010: anyone could still PATCH
-- watch_entries.status or POST a Mark straight through the Data API and get a Status that
-- disagrees with its Marks, a Completed Series with Episodes that haven't Aired, or dates
-- the rules never set. User story 43 asks that nothing goes around the rules.
--
-- So the table writes move to the functions, and signed-in users lose INSERT, UPDATE and
-- DELETE (and the TRUNCATE/REFERENCES/TRIGGER the platform's defaults hand out) on
-- watch_entries and episode_progress. SELECT and the policies of 0001/0011 stay: a Friend
-- still reads entries and Marks.
--
-- The functions now run as their owner (security definer). The policies no longer decide
-- whose rows they touch, so each one does: it refuses a call with no signed-in user
-- (42501 not_signed_in), and only ever reads or writes the row of auth.uid(). The four
-- transition functions already looked the entry up by (auth.uid(), media); update_entry,
-- keyed by entry id, now also requires that the entry is the caller's (P0002 as before
-- when it isn't). search_path stays fixed to public, where signed-in roles can't create
-- objects.
--
-- Removing an entry was a DELETE from the client. It becomes remove_entry(media): keyed by
-- media like the other functions, so a caller can't even name someone else's entry. It
-- removes nothing and succeeds when the Media isn't tracked, as the DELETE did; the Marks
-- and notes go with the entry (on delete cascade).
--
-- Rejected: keeping security invoker and adding column-level grants or triggers to
-- police direct writes. That would duplicate the rules in a second place, and a
-- trigger can't tell a function's write from the client's. Signatures, return shapes and
-- error codes are unchanged; only the bodies' first lines and update_entry's owner check
-- differ from 0025, 0028 and 0030.

-- ============ Table grants ============
revoke all on public.watch_entries    from anon, authenticated;
revoke all on public.episode_progress from anon, authenticated;
grant select on public.watch_entries    to authenticated;
grant select on public.episode_progress to authenticated;

-- ============ Set Status (body from 0030) ============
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
begin
  if v_user is null then
    raise exception 'not_signed_in' using errcode = '42501';
  end if;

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

-- ============ Add (body from 0028) ============
create or replace function public.track_media(p_media_id uuid, p_status public.watch_status)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_entry public.watch_entries;
begin
  if v_user is null then
    raise exception 'not_signed_in' using errcode = '42501';
  end if;

  select * into v_entry from public.watch_entries e
   where e.user_id = v_user and e.media_id = p_media_id;
  if found then
    return private.entry_result(v_entry.id, v_entry.status);
  end if;
  return public.set_status(p_media_id, p_status);
end;
$$;

revoke execute on function public.track_media(uuid, public.watch_status) from public, anon;
grant execute on function public.track_media(uuid, public.watch_status) to authenticated;

-- ============ Mark (body from 0030) ============
create or replace function public.mark_episodes(p_media_id uuid, p_episodes jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_today date := private.today();
  v_refused jsonb;
  v_entry public.watch_entries;
  v_previous public.watch_status;
begin
  if v_user is null then
    raise exception 'not_signed_in' using errcode = '42501';
  end if;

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

-- ============ Unmark (body from 0025) ============
create or replace function public.unmark_episodes(p_media_id uuid, p_episodes jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_entry public.watch_entries;
  v_counted integer;
begin
  if v_user is null then
    raise exception 'not_signed_in' using errcode = '42501';
  end if;

  select * into v_entry from public.watch_entries e
   where e.user_id = v_user and e.media_id = p_media_id
   for update;
  if not found then
    raise exception 'entry_not_found' using errcode = 'P0001';
  end if;

  with removed as (
    delete from public.episode_progress p
     using private.episode_refs(p_episodes) r
     where p.entry_id = v_entry.id
       and p.season_number = r.season_number and p.episode_number = r.episode_number
    returning p.season_number, p.episode_number
  )
  select count(*) into v_counted
    from removed r
    join public.episodes ep
      on ep.media_id = p_media_id
     and ep.season_number = r.season_number and ep.episode_number = r.episode_number
   where r.season_number > 0;

  if v_entry.status = 'completed' and v_counted > 0 then
    update public.watch_entries e
       set status = 'watching', finished_at = null
     where e.id = v_entry.id;
  else
    update public.watch_entries e set status = e.status where e.id = v_entry.id;
  end if;

  return private.entry_result(v_entry.id, v_entry.status);
end;
$$;

revoke execute on function public.unmark_episodes(uuid, jsonb) from public, anon;
grant execute on function public.unmark_episodes(uuid, jsonb) to authenticated;

-- ============ update_entry: Rating, notes and Paused (body from 0028) ============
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

  -- Updates the row even when the patch only carries notes, so the
  -- watch_entries_set_updated_at trigger bumps updated_at. Only the caller's own entry:
  -- someone else's is "not found", and its notes are never written.
  update public.watch_entries e set
    rating  = case when p_patch ? 'rating' then (p_patch ->> 'rating')::numeric else e.rating end,
    snoozed = case when p_patch ? 'snoozed' then (p_patch ->> 'snoozed')::boolean else e.snoozed end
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

-- ============ Remove ============
create or replace function public.remove_entry(p_media_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'not_signed_in' using errcode = '42501';
  end if;

  delete from public.watch_entries e
   where e.user_id = v_user and e.media_id = p_media_id;
end;
$$;

revoke execute on function public.remove_entry(uuid) from public, anon;
grant execute on function public.remove_entry(uuid) to authenticated;
