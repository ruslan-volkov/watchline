-- Mark and Unmark: mark_episodes / unmark_episodes save the Marks and move the Status in
-- one transaction (GLOSSARY.md: Mark, Unmark, Completed, Aired, Special, Progress).
-- Tests act as a signed-in user, seed the copy through apply_media_snapshot as production
-- does, and set the clock through `app.now`.
-- Run with `supabase test db` (needs `supabase start`).
begin;
select plan(43);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@test.local'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@test.local');
update public.profiles set timezone = 'Europe/Paris'
  where id = '00000000-0000-0000-0000-00000000000a';
update public.profiles set timezone = 'America/Los_Angeles'
  where id = '00000000-0000-0000-0000-00000000000b';

-- ============ Today is the day in the user's timezone ============
-- 2026-12-01 23:30 UTC is already 2 December in Paris, still 1 December in Los Angeles.
select set_config('app.now', '2026-12-01 23:30:00+00', true);

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
select is(private.today(), date '2026-12-02', 'today is the date in the profile timezone');
reset role;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
set local role authenticated;
select is(private.today(), date '2026-12-01', 'another timezone gives another date at the same instant');
reset role;

select is(private.today('00000000-0000-0000-0000-00000000000b'::uuid), date '2026-12-01',
  'the server can ask for any user''s today');

select set_config('app.now', '', true);
select is(private.today('00000000-0000-0000-0000-00000000000a'),
  (now() at time zone 'Europe/Paris')::date, 'without an override, today follows the clock');

select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select throws_ok('select private.today()', '42501', null, 'anon cannot call it');
reset role;

-- ============ The Catalogue copy ============
-- Les Veilleurs: Running. A Special, three Aired Episodes, the third airing 2 December,
-- and an undated Season 2.
-- Bureau 14: Ended. A Special and two Episodes, all Aired.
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
create temporary table comete on commit drop as
  select * from public.apply_media_snapshot($json${
    "tmdb_id": 100002, "media_type": "movie", "title": "Comète",
    "poster_path": null, "backdrop_path": null, "release_date": "2026-01-01", "run": null
    }$json$::jsonb);
reset role;
grant select on veilleurs, bureau, comete to authenticated;

-- A Media row from before the copy existed: never synced.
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

-- ============ Mark: an untracked Series becomes Watching ============
select set_config('app.now', '2026-12-01 23:30:00+00', true); -- 2 Dec in Paris, 1 Dec in LA
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;

create temporary table first_mark on commit drop as
  select public.mark_episodes((select id from veilleurs),
    '[{"season_number": 1, "episode_number": 1}]') as r;
select is((select r->'entry'->>'status' from first_mark), 'watching',
  'Marking an Episode of an untracked Series tracks it as Watching');
select is((select r->'previous_status' from first_mark), 'null'::jsonb,
  'the Status before is null when the Mark created the entry');
select is((select r->'entry'->>'started_at' from first_mark), '2026-12-02',
  'started_at is today in the user''s timezone');
select is((select pg_temp.marks_of(r) from first_mark), array['S1E1'], 'the result lists the Marks');
select is((select r->'marks'->0->>'watched_at' from first_mark), '2026-12-02',
  'a Mark is dated today in the user''s timezone');
select is(
  (select status::text from public.watch_entries where media_id = (select id from veilleurs)),
  'watching', 'the user reads the new entry');

-- ============ Aired, in the user's timezone, around midnight ============
select is(
  (select pg_temp.marks_of(public.mark_episodes((select id from veilleurs),
    '[{"season_number": 1, "episode_number": 3}]'))),
  array['S1E1', 'S1E3'], 'an Episode airing today in the user''s timezone can be Marked');
select is(
  pg_temp.error_of($$ select public.mark_episodes((select id from veilleurs),
    '[{"season_number": 2, "episode_number": 1}]') $$),
  'not_aired: [{"season_number": 2, "episode_number": 1}]',
  'an Episode with no Air Date has not Aired');

-- ============ Specials can be Marked and never count ============
select is(
  (select public.mark_episodes((select id from veilleurs),
    '[{"season_number": 0, "episode_number": 1}, {"season_number": 1, "episode_number": 2}]')
    ->'entry'->>'status'),
  'watching', 'every Aired Episode and a Special Marked, an undated one left: still Watching');

-- A later day: started_at isn't overwritten.
select set_config('app.now', '2026-12-05 12:00:00+00', true);
create temporary table later on commit drop as
  select public.mark_episodes((select id from veilleurs),
    '[{"season_number": 1, "episode_number": 1}]') as r;
select is((select r->>'previous_status' from later), 'watching',
  'the result carries the Status before the change');
select is((select r->'entry'->>'started_at' from later), '2026-12-02',
  'started_at is never overwritten');
select is((select r->'marks'->1->>'watched_at' from later), '2026-12-02',
  'Marking an Episode again keeps its Mark and its date');

-- ============ Completed when every numbered Episode is Marked ============
create temporary table done on commit drop as
  select public.mark_episodes((select id from bureau),
    '[{"season_number": 1, "episode_number": 1}, {"season_number": 1, "episode_number": 2}]') as r;
select is((select r->'entry'->>'status' from done), 'completed',
  'Marking every numbered Episode makes the Series Completed, Specials unmarked');
select is((select row(r->'entry'->>'started_at', r->'entry'->>'finished_at')::text from done),
  row('2026-12-05', '2026-12-05')::text, 'it is started and finished today');
select is(
  (select public.mark_episodes((select id from bureau),
    '[{"season_number": 0, "episode_number": 1}]')->'entry'->>'status'),
  'completed', 'Marking a Special of a Completed Series keeps it Completed');

-- ============ Refusals ============
select is(
  pg_temp.error_of($$ select public.mark_episodes((select id from veilleurs),
    '[{"season_number": 1, "episode_number": 2}, {"season_number": 1, "episode_number": 9}]') $$),
  'not_in_catalogue: [{"season_number": 1, "episode_number": 9}]',
  'an Episode the copy doesn''t list is refused');
select is(
  pg_temp.error_of($$ select public.mark_episodes((select id from comete),
    '[{"season_number": 1, "episode_number": 1}]') $$),
  'not_in_catalogue: [{"season_number": 1, "episode_number": 1}]',
  'a Movie has no Episodes to Mark');
select is(
  pg_temp.error_of($$ select public.mark_episodes('00000000-0000-0000-0000-0000000000f1',
    '[{"season_number": 1, "episode_number": 1}]') $$),
  'not_synced', 'a Media with no copy is refused');
select is(
  pg_temp.error_of($$ select public.mark_episodes('00000000-0000-0000-0000-0000000000ff',
    '[{"season_number": 1, "episode_number": 1}]') $$),
  'not_synced', 'an unknown Media is refused');
reset role;

-- Carol finished Bureau 14 before Marks were checked: Completed, with no Marks.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000c', 'carol@test.local');
insert into public.watch_entries (user_id, media_id, status, started_at, finished_at) values
  ('00000000-0000-0000-0000-00000000000c', (select id from bureau), 'completed',
   '2025-02-01', '2025-03-01');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
set local role authenticated;
select is(
  (select row(r->'entry'->>'status', r->'entry'->>'finished_at')::text
     from (select public.mark_episodes((select id from bureau),
       '[{"season_number": 1, "episode_number": 1}]') as r) x),
  row('completed', '2025-03-01')::text,
  'Marking never takes a Series out of Completed, nor moves finished_at');
reset role;

-- ============ Plan to Watch becomes Watching; Aired is per timezone ============
insert into public.watch_entries (user_id, media_id, status) values
  ('00000000-0000-0000-0000-00000000000b', (select id from bureau), 'plan_to_watch');

select set_config('app.now', '2026-12-01 23:30:00+00', true);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
set local role authenticated;
select is(
  pg_temp.error_of($$ select public.mark_episodes((select id from veilleurs),
    '[{"season_number": 1, "episode_number": 1}, {"season_number": 1, "episode_number": 3},
      {"season_number": 2, "episode_number": 1}]') $$),
  'not_aired: [{"season_number": 1, "episode_number": 3}, {"season_number": 2, "episode_number": 1}]',
  'at the same instant, an Episode not yet Aired in the user''s own timezone is refused, listed in the detail');
select is(
  (select count(*)::int from public.watch_entries where media_id = (select id from veilleurs)),
  0, 'a refused batch saves nothing, not even the entry');

create temporary table bob on commit drop as
  select public.mark_episodes((select id from bureau),
    '[{"season_number": 1, "episode_number": 1}]') as r;
select is((select row(r->>'previous_status', r->'entry'->>'status')::text from bob),
  row('plan_to_watch', 'watching')::text, 'Marking a Plan to Watch Series makes it Watching');
select is((select r->'entry'->>'started_at' from bob), '2026-12-01',
  'started_at is set the first time it becomes Watching, in the user''s timezone');

-- ============ Unmark ============
select is(
  (select public.mark_episodes((select id from bureau),
    '[{"season_number": 1, "episode_number": 2}]')->'entry'->>'finished_at'),
  '2026-12-01', 'finished_at is set when it becomes Completed');
create temporary table undone on commit drop as
  select public.unmark_episodes((select id from bureau),
    '[{"season_number": 1, "episode_number": 2}]') as r;
select is((select row(r->>'previous_status', r->'entry'->>'status')::text from undone),
  row('completed', 'watching')::text, 'Unmarking an Episode of a Completed Series makes it Watching');
select is((select row(r->'entry'->>'started_at', r->'entry'->'finished_at')::text from undone),
  row('2026-12-01', 'null')::text, 'leaving Completed clears finished_at and keeps started_at');
select is((select pg_temp.marks_of(r) from undone), array['S1E1'], 'the Mark is taken back');
create temporary table zero on commit drop as
  select public.unmark_episodes((select id from bureau),
    '[{"season_number": 1, "episode_number": 1}]') as r;
select is((select row(r->'entry'->>'status', pg_temp.marks_of(r)::text)::text from zero),
  row('watching', '{}')::text, 'Unmarking every Episode leaves it Watching');
select is(
  pg_temp.error_of($$ select public.unmark_episodes((select id from veilleurs),
    '[{"season_number": 1, "episode_number": 1}]') $$),
  'entry_not_found', 'Unmarking on an untracked Media is refused');
reset role;

-- Alice's Bureau 14 is Completed with its Special Marked: the Special never counted, so
-- taking it back leaves it Completed.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
select is(
  (select public.unmark_episodes((select id from bureau),
    '[{"season_number": 0, "episode_number": 1}]')->'entry'->>'status'),
  'completed', 'Unmarking a Special keeps a Series Completed');
reset role;

-- ============ Marking a Special makes a Series Watching ============
-- Dave has no entry for Bureau 14, Erin plans to watch it, Frank Dropped it. Each Marks
-- only its Special.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000d', 'dave@test.local'),
  ('00000000-0000-0000-0000-00000000000e', 'erin@test.local'),
  ('00000000-0000-0000-0000-0000000000a1', 'frank@test.local');
insert into public.watch_entries (user_id, media_id, status) values
  ('00000000-0000-0000-0000-00000000000e', (select id from bureau), 'plan_to_watch'),
  ('00000000-0000-0000-0000-0000000000a1', (select id from bureau), 'dropped');

create function pg_temp.mark_special_as(p_user uuid) returns text language plpgsql as $$
declare r jsonb;
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  set local role authenticated;
  r := public.mark_episodes((select id from bureau), '[{"season_number": 0, "episode_number": 1}]');
  reset role;
  return row(r->>'previous_status', r->'entry'->>'status', pg_temp.marks_of(r)::text)::text;
end;
$$;

select is(pg_temp.mark_special_as('00000000-0000-0000-0000-00000000000d'),
  row(null, 'watching', '{S0E1}')::text,
  'Marking a Special of an untracked Series tracks it as Watching');
select is(pg_temp.mark_special_as('00000000-0000-0000-0000-00000000000e'),
  row('plan_to_watch', 'watching', '{S0E1}')::text,
  'Marking a Special of a Plan to Watch Series makes it Watching');
select is(pg_temp.mark_special_as('00000000-0000-0000-0000-0000000000a1'),
  row('dropped', 'watching', '{S0E1}')::text,
  'Marking a Special of a Dropped Series makes it Watching');

-- ============ Marks on Episodes the copy no longer lists ============
-- Bob Marks all of Bureau 14; then the Catalogue drops S1E2 and adds S1E3.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
set local role authenticated;
select public.mark_episodes((select id from bureau),
  '[{"season_number": 1, "episode_number": 1}, {"season_number": 1, "episode_number": 2}]');
reset role;
set local role service_role;
select public.apply_media_snapshot($json${
  "tmdb_id": 200002, "media_type": "tv", "title": "Bureau 14",
  "poster_path": null, "backdrop_path": null, "release_date": "2025-01-10", "run": "ended",
  "seasons": [
    {"season_number": 1, "name": "Saison 1", "episodes": [
      {"episode_number": 1, "title": "Le premier jour", "air_date": "2025-01-10"},
      {"episode_number": 3, "title": "Le pot de départ", "air_date": "2025-01-24"}]}
  ]}$json$::jsonb);
reset role;
set local role authenticated;
select public.unmark_episodes((select id from bureau), '[{"season_number": 1, "episode_number": 1}]');
create temporary table kept on commit drop as
  select public.mark_episodes((select id from bureau),
    '[{"season_number": 1, "episode_number": 1}]') as r;
select is((select row(r->'entry'->>'status', pg_temp.marks_of(r)::text)::text from kept),
  row('watching', '{S1E1,S1E2}')::text,
  'a Mark on an Episode the copy no longer lists is kept and doesn''t count');
select is(
  (select public.mark_episodes((select id from bureau),
    '[{"season_number": 1, "episode_number": 3}]')->'entry'->>'status'),
  'completed', 'Marking every Episode the copy now lists makes it Completed');
reset role;

-- ============ Who can call them ============
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select throws_ok(
  $$ select public.mark_episodes('00000000-0000-0000-0000-0000000000f1', '[]') $$,
  '42501', null, 'anon cannot Mark');
select throws_ok(
  $$ select public.unmark_episodes('00000000-0000-0000-0000-0000000000f1', '[]') $$,
  '42501', null, 'anon cannot Unmark');
reset role;

select * from finish();
rollback;
