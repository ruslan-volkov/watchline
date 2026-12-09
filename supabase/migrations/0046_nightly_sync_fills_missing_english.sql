-- 0045 added the English to the Catalogue copy and marked every copy without it never
-- synced, so the nightly run (0027) would re-sync it. A copy the old sync-media synced
-- between 0045's push and the new function's deploy got a synced_at back, still with no
-- English. Due only by synced_at, it was never picked again unless someone opened its
-- details, so docs/deployment.md had a person find those copies and mark them by hand.
--
-- A tracked copy with no English is now due nightly, whatever its synced_at. Since 0045,
-- sync-media fills every missing translation before it writes (the other Language, then
-- the original title), so a synced copy always has title_en: one without it predates the
-- English, and it stops being due as soon as it is refreshed. The back-fill finishes on its
-- own, one night at a time, and the same rule catches any copy a future change leaves
-- without English.
--
-- Rejected: marking those copies never synced again (another `update ... synced_at =
-- null`). It fixes only the copies that exist when it runs, and a never-synced Series
-- refuses Completed by hand and Marking a whole Season (`not_synced`, 0031) until it is
-- refreshed.
--
-- Order: never synced first, as before, then the copies missing their English, then the
-- oldest, so a run cut short spends its time on what users can't read yet.
--
-- due_media is 0027's with that rule and that order. `create or replace` keeps its grants
-- (service_role only).

create or replace function public.due_media(p_cadence text)
returns setof uuid
language plpgsql
stable
security invoker
set search_path = public
as $$
declare
  v_today date :=
    (coalesce(nullif(current_setting('app.now', true), '')::timestamptz, now())
      at time zone 'UTC')::date;
begin
  if p_cadence is null or p_cadence not in ('nightly', 'weekly') then
    raise exception 'bad_cadence' using errcode = 'P0001';
  end if;

  return query
  select m.id
    from public.media m
   where exists (select 1 from public.watch_entries w where w.media_id = m.id)
     and case p_cadence
           when 'nightly' then
             m.synced_at is null
             or m.title_en is null
             or (m.media_type = 'tv'
                 and (m.run is null or m.run in ('unreleased', 'running')))
             or (m.media_type = 'movie'
                 and (m.release_date is null or m.release_date >= v_today))
           else
             m.synced_at is not null
             and m.media_type = 'tv'
             and m.run in ('ended', 'canceled')
         end
   order by m.synced_at is null desc, m.title_en is null desc, m.synced_at, m.id;
end;
$$;
