-- Dropped by hand (GLOSSARY.md: Status, Dropped, Mark): set_status to and from Dropped,
-- and how Mark and Unmark move a Dropped Series. Split from set_status.test.sql. Tests act
-- as a signed-in user, seed the copy through apply_media_snapshot as production does, and
-- set the clock through `app.now`.
-- Run with `supabase test db` (needs `supabase start`).
begin;
select plan(12);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000c', 'carol@test.local');
update public.profiles set timezone = 'Europe/Paris'
  where id = '00000000-0000-0000-0000-00000000000c';

-- ============ The Catalogue copy ============
-- Les Veilleurs: Running. A Special, three Episodes (the third airing 2 December) and an
-- undated Season 2: never every Episode Aired.
-- Bureau 14: Ended. A Special and two Episodes, all Aired.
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
create temporary table comete on commit drop as
  select * from public.apply_media_snapshot($json${
    "tmdb_id": 100002, "media_type": "movie", "title": "Comète",
    "poster_path": null, "backdrop_path": null, "release_date": "2026-01-01", "run": null
    }$json$::jsonb);
reset role;
grant select on veilleurs, bureau, comete to authenticated;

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

set local role authenticated;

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
