-- Setting Completed again on a Completed Series (GLOSSARY.md: Status, Completed, Mark):
-- set_status Marks the Episodes the Catalogue has listed since. Split from
-- set_status.test.sql. Tests act as a signed-in user, seed the copy through
-- apply_media_snapshot as production does, and set the clock through `app.now`.
-- Run with `supabase test db` (needs `supabase start`).
begin;
select plan(4);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@test.local');
update public.profiles set timezone = 'Europe/Paris'
  where id = '00000000-0000-0000-0000-00000000000a';

-- The error a statement raises, as `message: detail`, or null when it succeeds.
create function pg_temp.error_of(sql text) returns text language plpgsql as $$
declare v_message text; v_detail text;
begin
  execute sql;
  return null;
exception when others then
  get stacked diagnostics v_message = message_text, v_detail = pg_exception_detail;
  return v_message || coalesce(': ' || nullif(v_detail, ''), '');
end;
$$;

-- The Marks in a result, as 'S1E2' labels in order.
create function pg_temp.marks_of(r jsonb) returns text[] language sql as $$
  select coalesce(array_agg(format('S%sE%s', m->>'season_number', m->>'episode_number')
           order by (m->>'season_number')::int, (m->>'episode_number')::int), '{}')
    from jsonb_array_elements(r->'marks') m;
$$;

-- An entry's Status and dates, as one comparable text.
create function pg_temp.entry_of(r jsonb) returns text language sql as $$
  select format('%s started=%s finished=%s',
    r->'entry'->>'status', r->'entry'->>'started_at', r->'entry'->>'finished_at');
$$;

select set_config('app.now', '2026-12-02 03:00:00+00', true);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);

-- ============ Completed again on a Completed Series ============
-- Les Copains d'abord: Alice completes it on 2 December, then the Catalogue lists a new
-- Episode in the same Season (no Reopen). Setting Completed again Marks it, as Completed
-- from any other Status would.
reset role;
create function pg_temp.copains(p_episodes text) returns void language plpgsql as $$
begin
  perform public.apply_media_snapshot(format($json${
    "tmdb_id": 200006, "media_type": "tv", "title": "Les Copains d'abord",
    "poster_path": null, "backdrop_path": null, "release_date": "2025-05-01", "run": "ended",
    "seasons": [{"season_number": 1, "name": "Saison 1", "episodes": [%s]}]}$json$,
    p_episodes)::jsonb);
end;
$$;
create function pg_temp.copains_id() returns uuid language sql as $$
  select id from public.media where tmdb_id = 200006 and media_type = 'tv';
$$;
set local role service_role;
select pg_temp.copains($$
  {"episode_number": 1, "title": "La colocation", "air_date": "2025-05-01"},
  {"episode_number": 2, "title": "Le loyer", "air_date": "2025-05-08"}$$);
set local role authenticated;
select public.set_status(pg_temp.copains_id(), 'completed');
reset role;
set local role service_role;
select pg_temp.copains($$
  {"episode_number": 1, "title": "La colocation", "air_date": "2025-05-01"},
  {"episode_number": 2, "title": "Le loyer", "air_date": "2025-05-08"},
  {"episode_number": 3, "title": "Le voisin", "air_date": "2025-05-15"}$$);
set local role authenticated;
select is(
  (select format('%s marks=%s', e.status,
            (select count(*) from public.episode_progress p where p.entry_id = e.id))
     from public.watch_entries e where e.media_id = pg_temp.copains_id()),
  'completed marks=2', 'a new Episode in the same Season leaves the Series Completed');
select set_config('app.now', '2026-12-06 12:00:00+00', true);
create temporary table copains_again on commit drop as
  select public.set_status(pg_temp.copains_id(), 'completed') as r;
select is(
  (select pg_temp.entry_of(r) || ' previous=' || (r->>'previous_status') from copains_again),
  'completed started=2026-12-02 finished=2026-12-02 previous=completed',
  'Completed again on a Completed Series keeps its dates');
select is((select pg_temp.marks_of(r) from copains_again), array['S1E1', 'S1E2', 'S1E3'],
  'Completed again on a Completed Series Marks every numbered Episode not yet Marked');
reset role;
set local role service_role;
select pg_temp.copains($$
  {"episode_number": 1, "title": "La colocation", "air_date": "2025-05-01"},
  {"episode_number": 2, "title": "Le loyer", "air_date": "2025-05-08"},
  {"episode_number": 3, "title": "Le voisin", "air_date": "2025-05-15"},
  {"episode_number": 4, "title": "Épisode 4", "air_date": null}$$);
set local role authenticated;
select is(
  pg_temp.error_of($$ select public.set_status(pg_temp.copains_id(), 'completed') $$),
  'not_all_aired: [{"season_number": 1, "episode_number": 4}]',
  'Completed again still needs every Episode Aired');

select * from finish();
rollback;
