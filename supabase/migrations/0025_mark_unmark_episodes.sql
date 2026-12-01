-- Marking an Episode used to be two or three requests from the client: insert the Marks,
-- then guess the new Status from a count the screen had cached and write it with
-- update_entry. If the second request failed, or two taps raced, the Marks and the Status
-- disagreed: started_at was overwritten on every Mark, unmarking a Completed Series down to
-- zero left it Completed, and a quick double tap could miss Completed. Every date came from
-- the device's UTC day, so a Mark at 00:30 in Paris was saved as the day before, and the
-- database had no way to refuse a Mark on an Episode that hadn't Aired.
--
-- Now Mark and Unmark are one database function each, keyed by media id. In one
-- transaction, each locks the user's entry, writes or deletes the Marks, and moves the
-- Status by the rules in GLOSSARY.md (Mark, Unmark, Completed), checking every Episode
-- against the Catalogue copy (0023, 0024):
-- - mark_episodes creates the entry when the Media isn't tracked, moves anything but
--   Completed to Watching, and makes the Series Completed once every numbered Episode the
--   copy lists is Marked. It never takes a Series out of Completed.
-- - unmark_episodes moves Completed to Watching when it takes back a Mark that counted.
--   Zero Marks stays Watching: the user did start it.
-- - Specials (Season 0) and Episodes the copy no longer lists can carry Marks, but never
--   count toward Completed. Their Marks are kept.
-- - started_at is set the first time the entry starts and never overwritten; finished_at is
--   set when it becomes Completed and cleared when it leaves.
--
-- They run as the caller (security invoker), so the policies of 0001/0011 still decide
-- whose entry and Marks they touch. They return the entry after the change, its Marks and
-- the Status before it (null when the call created the entry), so the client can write the
-- result into its cache and see what changed without reading again.
--
-- Errors carry a stable code in the message, which the client turns into typed errors:
-- not_synced (the Media has no copy), not_in_catalogue, not_aired (the detail lists the
-- refused Episodes) and entry_not_found. A batch is all-or-nothing.
--
-- "Today" is the date in the user's profiles.timezone, from one private function that a
-- test can pin with the `app.now` setting. Rejected: passing today from the client (a
-- device can't be trusted to decide what has Aired) and the server's current_date (UTC).

-- ============ Today, in the user's timezone ============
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
        (select p.timezone from public.profiles p where p.id = p_user_id),
        'UTC')
  )::date;
$$;

revoke execute on function private.today(uuid) from public, anon;
grant execute on function private.today(uuid) to authenticated, service_role;

-- ============ Shared steps, private so they aren't RPC endpoints ============

-- The Episodes a call names, as (season_number, episode_number) rows, without repeats.
create or replace function private.episode_refs(p_episodes jsonb)
returns table (season_number integer, episode_number integer)
language sql
immutable
set search_path = public
as $$
  select distinct (e->>'season_number')::integer, (e->>'episode_number')::integer
    from jsonb_array_elements(coalesce(p_episodes, '[]'::jsonb)) as e;
$$;

-- Refused Episodes as the error detail lists them: a json array, in order.
create or replace function private.episode_list(p_refs jsonb)
returns text
language sql
immutable
set search_path = public
as $$
  select coalesce(
    jsonb_agg(r order by (r->>'season_number')::integer, (r->>'episode_number')::integer),
    '[]')::text
    from jsonb_array_elements(p_refs) as r;
$$;

-- Whether every numbered Episode the copy lists is Marked on the entry. A copy with no
-- numbered Episode has nothing to finish. Specials and Marks on Episodes the copy no
-- longer lists count neither way.
create or replace function private.all_episodes_marked(p_entry_id uuid, p_media_id uuid)
returns boolean
language sql
stable
set search_path = public
as $$
  select exists (
           select 1 from public.episodes ep
            where ep.media_id = p_media_id and ep.season_number > 0)
     and not exists (
           select 1 from public.episodes ep
            where ep.media_id = p_media_id and ep.season_number > 0
              and not exists (
                select 1 from public.episode_progress p
                 where p.entry_id = p_entry_id
                   and p.season_number = ep.season_number
                   and p.episode_number = ep.episode_number));
$$;

-- What Mark and Unmark return (and #59's set_status will): the entry after the change,
-- its Marks, and the Status before the change (null when the call created the entry).
create or replace function private.entry_result(p_entry_id uuid, p_previous public.watch_status)
returns jsonb
language sql
stable
set search_path = public
as $$
  select jsonb_build_object(
    'entry', (select to_jsonb(e) from public.watch_entries e where e.id = p_entry_id),
    'marks', (select coalesce(
                       jsonb_agg(to_jsonb(p) order by p.season_number, p.episode_number),
                       '[]')
                from public.episode_progress p where p.entry_id = p_entry_id),
    'previous_status', p_previous);
$$;

revoke execute on function private.episode_refs(jsonb) from public, anon;
revoke execute on function private.episode_list(jsonb) from public, anon;
revoke execute on function private.all_episodes_marked(uuid, uuid) from public, anon;
revoke execute on function private.entry_result(uuid, public.watch_status) from public, anon;
grant execute on function private.episode_refs(jsonb) to authenticated;
grant execute on function private.episode_list(jsonb) to authenticated;
grant execute on function private.all_episodes_marked(uuid, uuid) to authenticated;
grant execute on function private.entry_result(uuid, public.watch_status) to authenticated;

-- ============ Mark ============
-- p_episodes: [{"season_number": 1, "episode_number": 2}, ...]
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

  -- Never out of Completed. Anything else has now started: Watching, or Completed once
  -- every numbered Episode is Marked. A first start sets started_at, even straight to
  -- Completed.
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
    update public.watch_entries e
       set status = 'watching',
           started_at = coalesce(e.started_at, v_today)
     where e.id = v_entry.id;
  end if;

  return private.entry_result(v_entry.id, v_previous);
end;
$$;

revoke execute on function public.mark_episodes(uuid, jsonb) from public, anon;
grant execute on function public.mark_episodes(uuid, jsonb) to authenticated;

-- ============ Unmark ============
-- Any Mark can be taken back, Specials and Episodes the copy no longer lists included,
-- but only a Mark that counted takes a Series out of Completed.
create or replace function public.unmark_episodes(p_media_id uuid, p_episodes jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_entry public.watch_entries;
  v_counted integer;
begin
  select * into v_entry from public.watch_entries e
   where e.user_id = auth.uid() and e.media_id = p_media_id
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
