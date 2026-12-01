-- A Series' Seasons and Episodes in the Catalogue copy: apply_media_snapshot replaces them
-- whole, a failed sync keeps them, and signed-in users only read them.
-- Run with `supabase test db` (needs `supabase start`).
begin;
select plan(22);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@test.local');

-- ============ A snapshot stores every Season and Episode ============
set local role service_role;

create temporary table copains on commit drop as
  select * from public.apply_media_snapshot($json${
    "tmdb_id": 200006, "media_type": "tv", "title": "Les Copains d’abord",
    "poster_path": null, "backdrop_path": null, "release_date": "2026-05-15", "run": "ended",
    "seasons": [
      {"season_number": 0, "name": "Épisodes spéciaux", "episodes": [
        {"episode_number": 1, "title": "Le réveillon", "air_date": "2026-10-22"}]},
      {"season_number": 1, "name": "Saison 1", "episodes": [
        {"episode_number": 1, "title": "La colocation", "air_date": "2026-05-15"},
        {"episode_number": 2, "title": "Épisode 2", "air_date": "2026-05-22"},
        {"episode_number": 3, "title": "Épisode 3", "air_date": "2026-05-29"}]},
      {"season_number": 2, "name": "Saison 2", "episodes": [
        {"episode_number": 1, "title": "Épisode 1", "air_date": "2026-08-03"},
        {"episode_number": 2, "title": "Épisode 2", "air_date": null}]}
    ]}$json$::jsonb);
reset role;

select is(
  (select array_agg(row(season_number, name, is_special)::text order by season_number)
     from public.seasons where media_id = (select id from copains)),
  array[row(0, 'Épisodes spéciaux', true)::text,
        row(1, 'Saison 1', false)::text,
        row(2, 'Saison 2', false)::text],
  'every Season is stored, and Season 0 is flagged as Specials');
select is(
  (select count(*)::int from public.episodes where media_id = (select id from copains)),
  6, 'every Episode is stored, Specials included');
select is(
  (select row(title, air_date)::text from public.episodes
    where media_id = (select id from copains) and season_number = 1 and episode_number = 1),
  row('La colocation', date '2026-05-15')::text,
  'an Episode keeps its title and Air Date');
select is(
  (select air_date from public.episodes
    where media_id = (select id from copains) and season_number = 2 and episode_number = 2),
  null::date, 'an Episode with no Air Date is stored undated');

-- ============ A later snapshot replaces them whole ============
set local role service_role;
select is(
  (select id from public.apply_media_snapshot($json${
    "tmdb_id": 200006, "media_type": "tv", "title": "Les Copains d’abord",
    "poster_path": null, "backdrop_path": null, "release_date": "2026-05-15", "run": "ended",
    "seasons": [
      {"season_number": 1, "name": "Saison 1", "episodes": [
        {"episode_number": 1, "title": "La coloc", "air_date": "2026-05-16"},
        {"episode_number": 2, "title": "Épisode 2", "air_date": "2026-05-22"}]}
    ]}$json$::jsonb)),
  (select id from copains), 'applying the Series again keeps its id');
reset role;

select is(
  (select array_agg(season_number order by season_number) from public.seasons
    where media_id = (select id from copains)),
  array[1], 'Seasons the Catalogue no longer lists are gone');
select is(
  (select array_agg(row(season_number, episode_number, title, air_date)::text
                    order by season_number, episode_number)
     from public.episodes where media_id = (select id from copains)),
  array[row(1, 1, 'La coloc', date '2026-05-16')::text,
        row(1, 2, 'Épisode 2', date '2026-05-22')::text],
  'Episodes are replaced: changed ones updated, missing ones gone');

-- ============ A Movie has no Seasons ============
set local role service_role;
create temporary table comete on commit drop as
  select * from public.apply_media_snapshot(
    '{"tmdb_id": 100002, "media_type": "movie", "title": "Comète", "poster_path": null,
      "backdrop_path": null, "release_date": "2026-12-02", "run": null, "seasons": []}'::jsonb);
reset role;
select is((select count(*)::int from public.seasons where media_id = (select id from comete)),
  0, 'a Movie has no Seasons');

-- ============ A failed sync keeps them ============
set local role service_role;
select isnt(
  (select sync_error from public.record_media_sync_failure(200006, 'tv', 'Season 2 failed')),
  null, 'the failure is recorded');
reset role;
select is(
  (select count(*)::int from public.episodes where media_id = (select id from copains)),
  2, 'a failed sync keeps the Episodes');

-- ============ A bad snapshot changes nothing ============
set local role service_role;
select throws_ok(
  $$ select public.apply_media_snapshot($json${
    "tmdb_id": 200006, "media_type": "tv", "title": "Les Copains d’abord", "run": "ended",
    "seasons": [{"season_number": 1, "name": "Saison 1", "episodes": [
      {"episode_number": 1, "title": "A", "air_date": "2026-05-16"},
      {"episode_number": 1, "title": "B", "air_date": "2026-05-16"}]}]}$json$::jsonb) $$,
  '23505', null, 'a snapshot listing an Episode twice is refused');
reset role;
select is(
  (select title from public.episodes
    where media_id = (select id from copains) and season_number = 1 and episode_number = 1),
  'La coloc', 'a refused snapshot leaves the previous copy whole');

-- ============ The sync's role writes only through the function ============
set local role service_role;
select throws_ok(
  $$ insert into public.seasons (media_id, season_number, name)
     values ((select id from public.media where tmdb_id = 100002), 1, 'x') $$,
  '42501', null, 'the sync cannot write Seasons directly');
select throws_ok(
  $$ delete from public.episodes $$,
  '42501', null, 'the sync cannot write Episodes directly');
reset role;

-- ============ Signed-in users read them and nothing more ============
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
select is(
  (select count(*)::int from public.episodes e
     join public.seasons s using (media_id, season_number)
    where s.media_id = (select id from public.media where tmdb_id = 200006)),
  2, 'a signed-in user reads Seasons and Episodes');
select throws_ok(
  $$ insert into public.seasons (media_id, season_number, name)
     values ((select id from public.media where tmdb_id = 100002), 1, 'Fake') $$,
  '42501', null, 'a signed-in user cannot add a Season');
select throws_ok(
  $$ update public.episodes set air_date = '2020-01-01' $$,
  '42501', null, 'a signed-in user cannot change an Air Date');
select throws_ok(
  $$ delete from public.episodes $$,
  '42501', null, 'a signed-in user cannot delete an Episode');
reset role;

select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select throws_ok($$ select * from public.episodes $$,
  '42501', null, 'anonymous callers cannot read Episodes');
reset role;

select is(
  (select coalesce(string_agg(distinct privilege_type, ','), '')
     from information_schema.role_table_grants
    where grantee = 'authenticated' and table_schema = 'public'
      and table_name in ('seasons', 'episodes')),
  'SELECT',
  'signed-in users hold SELECT on Seasons and Episodes and nothing else');
select is(
  (select coalesce(string_agg(distinct privilege_type, ','), '')
     from information_schema.role_table_grants
    where grantee = 'service_role' and table_schema = 'public'
      and table_name in ('seasons', 'episodes')),
  'SELECT',
  'the sync''s role holds SELECT on Seasons and Episodes and nothing else');
select ok(
  (select bool_and(relrowsecurity) from pg_class
    where oid in ('public.seasons'::regclass, 'public.episodes'::regclass)),
  'RLS is on for Seasons and Episodes');

select * from finish();
rollback;
