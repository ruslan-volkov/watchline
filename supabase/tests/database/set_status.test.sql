-- Setting a Status by hand and adding a Media: set_status and track_media move the Status
-- in one transaction (GLOSSARY.md: Status, Completed, Mark), and update_entry can no longer
-- change it. Tests act as a signed-in user, seed the copy through apply_media_snapshot as
-- production does, and set the clock through `app.now`.
-- Run with `supabase test db` (needs `supabase start`).
begin;
select plan(55);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@test.local'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@test.local'),
  ('00000000-0000-0000-0000-00000000000c', 'carol@test.local');
update public.profiles set timezone = 'Europe/Paris'
  where id in ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000c');
update public.profiles set timezone = 'America/Los_Angeles'
  where id = '00000000-0000-0000-0000-00000000000b';

-- ============ The Catalogue copy ============
-- Les Veilleurs: Running. A Special, three Episodes (the third airing 2 December) and an
-- undated Season 2: never every Episode Aired.
-- Bureau 14: Ended. A Special and two Episodes, all Aired.
-- Signal: Unreleased, the copy lists no Episode yet.
-- Comète: a Movie.
set local role service_role;
create temporary table veilleurs on commit drop as
  select * from public.apply_media_snapshot($json${
    "tmdb_id": 200005, "media_type": "tv", "title": "Les Veilleurs",
    "poster_path": null, "backdrop_path": null, "release_date": "2026-11-01", "run": "running",
    "seasons": [
      {"season_number": 0, "name": "Épisodes spéciaux", "episodes": [
        {"episode_number": 1, "title": "Le making-of", "air_date": "2026-10-01"}]},
      {"season_number": 1, "name": "Saison 1", "episodes": [
        {"episode_number": 1, "title": "La relève", "air_date": "2026-11-01"},
        {"episode_number": 2, "title": "Salle 12", "air_date": "2026-11-08"},
        {"episode_number": 3, "title": "Minuit", "air_date": "2026-12-02"}]},
      {"season_number": 2, "name": "Saison 2", "episodes": [
        {"episode_number": 1, "title": "Épisode 1", "air_date": null}]}
    ]}$json$::jsonb);
create temporary table bureau on commit drop as
  select * from public.apply_media_snapshot($json${
    "tmdb_id": 200002, "media_type": "tv", "title": "Bureau 14",
    "poster_path": null, "backdrop_path": null, "release_date": "2025-01-10", "run": "ended",
    "seasons": [
      {"season_number": 0, "name": "Épisodes spéciaux", "episodes": [
        {"episode_number": 1, "title": "Noël au bureau", "air_date": "2025-12-24"}]},
      {"season_number": 1, "name": "Saison 1", "episodes": [
        {"episode_number": 1, "title": "Le premier jour", "air_date": "2025-01-10"},
        {"episode_number": 2, "title": "La dernière réunion", "air_date": "2025-01-17"}]}
    ]}$json$::jsonb);
create temporary table signal on commit drop as
  select * from public.apply_media_snapshot($json${
    "tmdb_id": 200003, "media_type": "tv", "title": "Signal",
    "poster_path": null, "backdrop_path": null, "release_date": null, "run": "unreleased"
    }$json$::jsonb);
create temporary table comete on commit drop as
  select * from public.apply_media_snapshot($json${
    "tmdb_id": 100002, "media_type": "movie", "title": "Comète",
    "poster_path": null, "backdrop_path": null, "release_date": "2026-01-01", "run": null
    }$json$::jsonb);
reset role;
grant select on veilleurs, bureau, signal, comete to authenticated;

-- A Series row from before the copy existed: never synced.
insert into public.media (id, tmdb_id, media_type, title, synced_at) values
  ('00000000-0000-0000-0000-0000000000f1', 999001, 'tv', 'Ancienne série', null);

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

select set_config('app.now', '2026-12-01 23:30:00+00', true); -- 2 Dec in Paris, 1 Dec in LA
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;

-- ============ set_status tracks an untracked Media ============
create temporary table to_watching on commit drop as
  select public.set_status((select id from veilleurs), 'watching') as r;
select is((select pg_temp.entry_of(r) || ' previous=' || coalesce(r->>'previous_status', 'null')
             from to_watching),
  'watching started=2026-12-02 finished= previous=null',
  'Watching on an untracked Series tracks it, started today in the user''s timezone');

select is(
  (select pg_temp.entry_of(r) || ' previous=' || coalesce(r->>'previous_status', 'null')
     from (select public.set_status((select id from comete), 'plan_to_watch') as r) x),
  'plan_to_watch started= finished= previous=null',
  'Plan to Watch on an untracked Movie tracks it with no dates');

-- ============ Every transition between the Statuses ============
-- Plan to Watch → Watching: started today. The clock then moves on, so a date that is
-- kept is told apart from one written again.
select is(
  (select pg_temp.entry_of(r) || ' previous=' || (r->>'previous_status')
     from (select public.set_status((select id from comete), 'watching') as r) x),
  'watching started=2026-12-02 finished= previous=plan_to_watch',
  'Plan to Watch → Watching sets started_at and returns the Status before');
select set_config('app.now', '2026-12-05 12:00:00+00', true);

select is(
  (select pg_temp.entry_of(r)
     from (select public.set_status((select id from comete), 'watching') as r) x),
  'watching started=2026-12-02 finished=',
  'setting the Status the entry already has changes nothing');
select is(
  (select pg_temp.entry_of(r) || ' previous=' || (r->>'previous_status')
     from (select public.set_status((select id from comete), 'completed') as r) x),
  'completed started=2026-12-02 finished=2026-12-05 previous=watching',
  'Watching → Completed sets finished_at today and keeps started_at');
select set_config('app.now', '2026-12-06 12:00:00+00', true);
select is(
  (select pg_temp.entry_of(r)
     from (select public.set_status((select id from comete), 'completed') as r) x),
  'completed started=2026-12-02 finished=2026-12-05',
  'setting Completed again keeps the day it was finished');
select is(
  (select pg_temp.entry_of(r)
     from (select public.set_status((select id from comete), 'watching') as r) x),
  'watching started=2026-12-02 finished=',
  'Completed → Watching clears finished_at and keeps started_at');
select is(
  (select pg_temp.entry_of(r)
     from (select public.set_status((select id from comete), 'plan_to_watch') as r) x),
  'plan_to_watch started=2026-12-02 finished=',
  'Watching → Plan to Watch keeps started_at');
select is(
  (select pg_temp.entry_of(r)
     from (select public.set_status((select id from comete), 'completed') as r) x),
  'completed started=2026-12-02 finished=2026-12-06',
  'Plan to Watch → Completed sets finished_at and keeps the first started_at');
select is(
  (select pg_temp.entry_of(r)
     from (select public.set_status((select id from comete), 'plan_to_watch') as r) x),
  'plan_to_watch started=2026-12-02 finished=',
  'Completed → Plan to Watch clears finished_at');
select is(
  (select status::text || ' ' || started_at from public.watch_entries
    where media_id = (select id from comete)),
  'plan_to_watch 2026-12-02', 'the user reads the entry as set_status left it');

-- ============ Completed by hand Marks the rest of a Series ============
-- Alice has Marked S1E1 of Bureau 14 on 1 December.
select set_config('app.now', '2026-12-01 12:00:00+00', true);
select public.mark_episodes((select id from bureau), '[{"season_number": 1, "episode_number": 1}]');
select set_config('app.now', '2026-12-05 12:00:00+00', true);
create temporary table bureau_done on commit drop as
  select public.set_status((select id from bureau), 'completed') as r;
select is((select pg_temp.entry_of(r) || ' previous=' || (r->>'previous_status') from bureau_done),
  'completed started=2026-12-01 finished=2026-12-05 previous=watching',
  'Completed by hand on a Series follows the date rules');
select is((select pg_temp.marks_of(r) from bureau_done), array['S1E1', 'S1E2'],
  'Completed by hand Marks every numbered Episode not yet Marked, and no Special');
select is(
  (select string_agg(format('S%sE%s=%s', m->>'season_number', m->>'episode_number', m->>'watched_at'),
     ' ' order by m->>'episode_number') from bureau_done, jsonb_array_elements(r->'marks') m),
  'S1E1=2026-12-01 S1E2=2026-12-05',
  'an existing Mark keeps its day; the new ones are dated today');
select is(
  (select public.mark_episodes((select id from bureau), '[{"season_number": 1, "episode_number": 1}]')
     ->'entry'->>'status'),
  'completed', 'the next Mark leaves the Series Completed');

-- Undone and redone: Completed → Watching keeps the Marks.
select is(
  (select pg_temp.marks_of(r) || array[r->'entry'->>'status']
     from (select public.set_status((select id from bureau), 'watching') as r) x),
  array['S1E1', 'S1E2', 'watching'], 'leaving Completed by hand keeps the Marks');

-- An untracked Series straight to Completed.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
create temporary table bob_bureau on commit drop as
  select public.set_status((select id from bureau), 'completed') as r;
select is(
  (select pg_temp.entry_of(r) || ' ' || array_to_string(pg_temp.marks_of(r), ',') from bob_bureau),
  'completed started=2026-12-05 finished=2026-12-05 S1E1,S1E2',
  'Completed on an untracked Series tracks it and Marks every numbered Episode');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);

-- ============ Completed by hand needs every Episode Aired ============
-- 2 December 03:00 UTC: already 2 December in Paris (S1E3 has Aired), still 1 December in
-- Los Angeles. S2E1 has no Air Date, so it hasn't Aired anywhere.
select set_config('app.now', '2026-12-02 03:00:00+00', true);
select is(
  pg_temp.error_of($$ select public.set_status((select id from veilleurs), 'completed') $$),
  'not_all_aired: [{"season_number": 2, "episode_number": 1}]',
  'Completed by hand fails with not_all_aired, listing the Episodes that haven''t Aired');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select is(
  pg_temp.error_of($$ select public.set_status((select id from veilleurs), 'completed') $$),
  'not_all_aired: [{"season_number": 1, "episode_number": 3}, {"season_number": 2, "episode_number": 1}]',
  'Aired is checked in the user''s timezone');
select is((select count(*)::int from public.watch_entries where media_id = (select id from veilleurs)),
  0, 'a refused Completed creates no entry');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select is(
  (select format('%s marks=%s', e.status,
            (select count(*) from public.episode_progress p where p.entry_id = e.id))
     from public.watch_entries e where e.media_id = (select id from veilleurs)),
  'watching marks=0', 'a refused Completed leaves the entry and its Marks as they were');
select is(
  pg_temp.error_of($$ select public.set_status((select id from signal), 'completed') $$),
  'not_all_aired: []', 'a Series whose copy lists no Episode cannot be Completed');

-- ============ not_synced ============
select is(
  pg_temp.error_of($$ select public.set_status('00000000-0000-0000-0000-0000000000f1', 'completed') $$),
  'not_synced', 'Completed on a Series that was never synced fails with not_synced');
select is(
  (select r->'entry'->>'status'
     from (select public.set_status('00000000-0000-0000-0000-0000000000f1', 'watching') as r) x),
  'watching', 'any other Status works without a copy');
select is(
  pg_temp.error_of($$ select public.set_status('00000000-0000-0000-0000-0000000000ff', 'watching') $$),
  'not_synced', 'a Media with no row at all fails with not_synced');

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
select set_config('app.now', '2026-12-02 03:00:00+00', true);

-- ============ Adding a Media ============
-- track_media creates the entry with the chosen Status, and leaves a tracked one alone.
select set_config('app.now', '2026-12-05 12:00:00+00', true);
select is(
  (select pg_temp.entry_of(r) || ' previous=' || coalesce(r->>'previous_status', 'null')
     from (select public.track_media((select id from signal), 'watching') as r) x),
  'watching started=2026-12-05 finished= previous=null',
  'adding an untracked Media tracks it at the chosen Status, by the same date rules');
select set_config('app.now', '2026-12-07 12:00:00+00', true);
create temporary table re_add on commit drop as
  select public.track_media((select id from signal), 'plan_to_watch') as r;
select is((select pg_temp.entry_of(r) || ' previous=' || (r->>'previous_status') from re_add),
  'watching started=2026-12-05 finished= previous=watching',
  'adding an already-tracked Media keeps its Status and dates, and says which Status it kept');
select is(
  (select pg_temp.entry_of(r) || ' ' || array_to_string(pg_temp.marks_of(r), ',')
     from (select public.track_media((select id from bureau), 'plan_to_watch') as r) x),
  'watching started=2026-12-01 finished= S1E1,S1E2',
  'adding a tracked Series keeps its Marks');
select is(
  pg_temp.error_of($$ select public.track_media((select id from veilleurs), 'completed') $$),
  null, 'adding a tracked Series as Completed is not refused: nothing is set');
select is(
  (select array_to_string(pg_temp.marks_of(r), ',') || ' ' || (r->'entry'->>'status')
     from (select public.track_media((select id from comete), 'completed') as r) x),
  ' plan_to_watch', 'adding a tracked Movie as Completed leaves it as it was');
reset role;

-- An untracked Series added as Completed: Marks every Episode, or not_all_aired.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
set local role authenticated;
select is(
  pg_temp.error_of($$ select public.track_media((select id from veilleurs), 'completed') $$),
  'not_all_aired: [{"season_number": 2, "episode_number": 1}]',
  'adding an untracked Series as Completed needs every Episode Aired');
reset role;

-- ============ Only signed-in users, each on their own entry ============
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select throws_ok($$ select public.set_status((select id from comete), 'watching') $$,
  '42501', null, 'anon cannot call set_status');
select throws_ok($$ select public.track_media((select id from comete), 'watching') $$,
  '42501', null, 'anon cannot call track_media');
reset role;
select is(
  (select string_agg(format('%s=%s', u.email, e.status), ' ' order by u.email)
     from public.watch_entries e join auth.users u on u.id = e.user_id
    where e.media_id = (select id from bureau)),
  'alice@test.local=watching bob@test.local=completed',
  'each user''s set_status moved only their own entry');

-- ============ update_entry no longer changes a Status ============
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
create temporary table comete_entry on commit drop as
  select id from public.watch_entries where media_id = (select id from comete);
select is(
  pg_temp.error_of(format($$ select public.update_entry(%L, '{"status": "completed"}') $$,
    (select id from comete_entry))),
  'status_not_editable: ["status"]', 'update_entry refuses status');
select is(
  pg_temp.error_of(format(
    $$ select public.update_entry(%L, '{"rating": 4, "started_at": "2026-01-01", "finished_at": null}') $$,
    (select id from comete_entry))),
  'status_not_editable: ["finished_at", "started_at"]',
  'update_entry refuses started_at and finished_at, and saves nothing of the patch');
select is(
  (select format('%s rating=%s started=%s', status, rating, started_at)
     from public.watch_entries where id = (select id from comete_entry)),
  'plan_to_watch rating= started=2026-12-02', 'a refused patch changed nothing');
select lives_ok(
  format($$ select public.update_entry(%L, '{"rating": 4, "notes": "Beau", "snoozed": true}') $$,
    (select id from comete_entry)),
  'update_entry still saves Rating, notes and Paused');
select is(
  (select format('%s rating=%s snoozed=%s', status, rating, snoozed)
     from public.watch_entries where id = (select id from comete_entry)),
  'plan_to_watch rating=4.0 snoozed=t', 'the Rating and Paused are saved, the Status untouched');

-- ============ Dropped ============
-- Carol's entries. Dropping touches neither date; leaving Dropped follows the rules of the
-- Status it goes to. Unmark leaves a Dropped Series Dropped, and Mark resumes it.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);

-- A Movie through every transition to and from Dropped.
select set_config('app.now', '2026-12-01 12:00:00+00', true);
select public.set_status((select id from comete), 'watching');
select set_config('app.now', '2026-12-02 12:00:00+00', true);
select is(
  (select pg_temp.entry_of(r) || ' previous=' || (r->>'previous_status')
     from (select public.set_status((select id from comete), 'dropped') as r) x),
  'dropped started=2026-12-01 finished= previous=watching',
  'Watching → Dropped keeps started_at');
select is(
  (select pg_temp.entry_of(r) || ' previous=' || (r->>'previous_status')
     from (select public.set_status((select id from comete), 'plan_to_watch') as r) x),
  'plan_to_watch started=2026-12-01 finished= previous=dropped',
  'Dropped → Plan to Watch keeps started_at');
select is(
  (select pg_temp.entry_of(r) || ' previous=' || (r->>'previous_status')
     from (select public.set_status((select id from comete), 'dropped') as r) x),
  'dropped started=2026-12-01 finished= previous=plan_to_watch',
  'Plan to Watch → Dropped touches no date');
select set_config('app.now', '2026-12-04 12:00:00+00', true);
select is(
  (select pg_temp.entry_of(r) || ' previous=' || (r->>'previous_status')
     from (select public.set_status((select id from comete), 'watching') as r) x),
  'watching started=2026-12-01 finished= previous=dropped',
  'Dropped → Watching keeps the first started_at');
select public.set_status((select id from comete), 'dropped');
select set_config('app.now', '2026-12-05 12:00:00+00', true);
select is(
  (select pg_temp.entry_of(r) || ' previous=' || (r->>'previous_status')
     from (select public.set_status((select id from comete), 'completed') as r) x),
  'completed started=2026-12-01 finished=2026-12-05 previous=dropped',
  'Dropped → Completed sets finished_at today');

-- Bureau 14: Completed on 1 December, then Dropped.
select set_config('app.now', '2026-12-01 12:00:00+00', true);
select public.set_status((select id from bureau), 'completed');
select set_config('app.now', '2026-12-03 12:00:00+00', true);
select is(
  (select pg_temp.entry_of(r) || ' previous=' || (r->>'previous_status')
     from (select public.set_status((select id from bureau), 'dropped') as r) x),
  'dropped started=2026-12-01 finished=2026-12-01 previous=completed',
  'Completed → Dropped keeps both dates');
select set_config('app.now', '2026-12-04 12:00:00+00', true);
select is(
  (select pg_temp.entry_of(r) || ' previous=' || (r->>'previous_status')
     from (select public.set_status((select id from bureau), 'dropped') as r) x),
  'dropped started=2026-12-01 finished=2026-12-01 previous=dropped',
  'setting Dropped again changes nothing');
select is(
  (select pg_temp.entry_of(r) || ' marks=' || array_to_string(pg_temp.marks_of(r), ',')
     from (select public.unmark_episodes((select id from bureau),
             '[{"season_number": 1, "episode_number": 1}, {"season_number": 1, "episode_number": 2}]') as r) x),
  'dropped started=2026-12-01 finished=2026-12-01 marks=',
  'Unmarking leaves a Dropped Series Dropped, with its dates');
select set_config('app.now', '2026-12-05 12:00:00+00', true);
select is(
  (select pg_temp.entry_of(r) || ' previous=' || (r->>'previous_status')
     from (select public.mark_episodes((select id from bureau),
             '[{"season_number": 1, "episode_number": 1}]') as r) x),
  'watching started=2026-12-01 finished= previous=dropped',
  'a Mark resumes a Dropped Series: Watching, started_at kept, the old finished_at cleared');
select public.set_status((select id from bureau), 'dropped');
select set_config('app.now', '2026-12-06 12:00:00+00', true);
select is(
  (select pg_temp.entry_of(r) || ' previous=' || (r->>'previous_status')
     from (select public.mark_episodes((select id from bureau),
             '[{"season_number": 1, "episode_number": 2}]') as r) x),
  'completed started=2026-12-01 finished=2026-12-06 previous=dropped',
  'a Mark that leaves no numbered Episode unmarked takes a Dropped Series to Completed');

-- Les Veilleurs: Dropped before ever starting it.
select set_config('app.now', '2026-12-10 12:00:00+00', true);
select is(
  (select pg_temp.entry_of(r) || ' previous=' || coalesce(r->>'previous_status', 'null')
     from (select public.set_status((select id from veilleurs), 'dropped') as r) x),
  'dropped started= finished= previous=null',
  'Dropped on an untracked Media tracks it with no dates');
select set_config('app.now', '2026-12-11 12:00:00+00', true);
select is(
  (select pg_temp.entry_of(r) || ' previous=' || (r->>'previous_status')
     from (select public.mark_episodes((select id from veilleurs),
             '[{"season_number": 1, "episode_number": 1}]') as r) x),
  'watching started=2026-12-11 finished= previous=dropped',
  'a Mark on a Dropped Series never started sets started_at today');

select * from finish();
rollback;
