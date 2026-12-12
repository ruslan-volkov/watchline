begin;
select plan(18);

select set_config('app.now', '2026-12-03 12:00:00+00', true);

select ok(not has_function_privilege('anon', 'private.guests_created_per_day(integer)', 'execute'),
  'anon cannot count Guests');
select ok(not has_function_privilege('authenticated', 'private.guests_created_per_day(integer)', 'execute'),
  'authenticated (a User or a Guest) cannot count Guests');
select ok(not has_function_privilege('service_role', 'private.guests_created_per_day(integer)', 'execute'),
  'service_role cannot count Guests');
select ok(not has_function_privilege('anon', 'private.guest_only_catalogue()', 'execute'),
  'anon cannot count the Catalogue rows only Guests track');
select ok(not has_function_privilege('authenticated', 'private.guest_only_catalogue()', 'execute'),
  'authenticated cannot count the Catalogue rows only Guests track');
select ok(not has_function_privilege('service_role', 'private.guest_only_catalogue()', 'execute'),
  'service_role cannot count the Catalogue rows only Guests track');
select ok(not has_table_privilege('authenticated', 'private.guest_creations', 'select'),
  'authenticated cannot read the daily Guest counts');
select ok(not has_table_privilege('anon', 'private.guest_creations', 'insert'),
  'anon cannot write the daily Guest counts');

insert into auth.users (id, email, is_anonymous, created_at) values
  ('00000000-0000-0000-0000-0000000000d1', null, true, '2026-12-01 08:00:00+00'),
  ('00000000-0000-0000-0000-0000000000d2', null, true, '2026-12-01 14:00:00+00'),
  ('00000000-0000-0000-0000-0000000000d3', null, true, '2026-12-01 23:59:00+00'),
  ('00000000-0000-0000-0000-00000000000a', 'alice@test.local', false, '2026-12-02 09:00:00+00'),
  ('00000000-0000-0000-0000-0000000000d4', null, true, '2026-12-03 09:00:00+00');

select results_eq(
  $$ select day, guests from private.guests_created_per_day(3) $$,
  $$ values ('2026-12-01'::date, 3), ('2026-12-02'::date, 0), ('2026-12-03'::date, 1) $$,
  'the last 3 days, oldest first, with a day that created no Guest at 0 and the User left out');

select results_eq(
  $$ select day, guests from private.guests_created_per_day(1) $$,
  $$ values ('2026-12-03'::date, 1) $$,
  'the window ends on today (app.now) and goes back the number of days asked');

update auth.users set email = 'd1@test.local', is_anonymous = false
  where id = '00000000-0000-0000-0000-0000000000d1';
delete from auth.users where id = '00000000-0000-0000-0000-0000000000d2';
select results_eq(
  $$ select guests from private.guests_created_per_day(3) where day = '2026-12-01' $$,
  $$ values (3) $$,
  'a Guest who signed up and a Guest the cleanup deleted still count on the day they were created');

-- GoTrue's created_at has no default: a Guest inserted without one must still be created,
-- and counts on the day of the insert, rather than failing the sign-in.
insert into auth.users (id, email, is_anonymous) values
  ('00000000-0000-0000-0000-0000000000d5', null, true);
select set_config('app.now', now()::text, true);
select results_eq(
  $$ select guests from private.guests_created_per_day(1) $$,
  $$ values (1) $$,
  'a Guest created with no created_at counts on the day of the insert');
select set_config('app.now', '2026-12-03 12:00:00+00', true);

select throws_ok(
  $$ select * from private.guests_created_per_day(0) $$,
  '22023', null,
  'a window of no days is refused');

set local role service_role;
create temporary table bureau on commit drop as
  select * from public.apply_media_snapshot($json${
    "tmdb_id": 200112, "media_type": "tv", "title": "Bureau 14",
    "poster_path": null, "backdrop_path": null, "release_date": "2025-01-10", "run": "ended",
    "seasons": [
      {"season_number": 1, "name": "Saison 1", "episodes": [
        {"episode_number": 1, "title": "Le premier jour", "air_date": "2025-01-10"},
        {"episode_number": 2, "title": "La dernière réunion", "air_date": "2025-01-17"}]}
    ]}$json$::jsonb);
create temporary table comete on commit drop as
  select * from public.apply_media_snapshot($json${
    "tmdb_id": 300112, "media_type": "movie", "title": "Comète",
    "poster_path": null, "backdrop_path": null, "release_date": "2024-06-01"}$json$::jsonb);
create temporary table rivage on commit drop as
  select * from public.apply_media_snapshot($json${
    "tmdb_id": 200113, "media_type": "tv", "title": "Rivage",
    "poster_path": null, "backdrop_path": null, "release_date": "2023-03-01", "run": "ended",
    "seasons": [
      {"season_number": 0, "name": "Épisodes spéciaux", "episodes": [
        {"episode_number": 1, "title": "Coulisses", "air_date": "2023-05-01"}]},
      {"season_number": 1, "name": "Saison 1", "episodes": [
        {"episode_number": 1, "title": "La marée", "air_date": "2023-03-01"},
        {"episode_number": 2, "title": "Le phare", "air_date": "2023-03-08"}]}
    ]}$json$::jsonb);
create temporary table phare on commit drop as
  select * from public.apply_media_snapshot($json${
    "tmdb_id": 300113, "media_type": "movie", "title": "Phare",
    "poster_path": null, "backdrop_path": null, "release_date": "2022-01-01"}$json$::jsonb);
reset role;

select results_eq(
  $$ select media, seasons, episodes, untracked_media from private.guest_only_catalogue() $$,
  $$ values (0, 0, 0, 4) $$,
  'with no Watch Entry, nothing is tracked only by Guests and every Media is untracked');

insert into public.watch_entries (user_id, media_id, status) values
  ('00000000-0000-0000-0000-0000000000d3', (select id from bureau), 'watching'),
  ('00000000-0000-0000-0000-0000000000d3', (select id from comete), 'plan_to_watch'),
  ('00000000-0000-0000-0000-00000000000a', (select id from comete), 'completed'),
  ('00000000-0000-0000-0000-0000000000d4', (select id from rivage), 'plan_to_watch');

select results_eq(
  $$ select media, seasons, episodes, untracked_media from private.guest_only_catalogue() $$,
  $$ values (2, 3, 5, 1) $$,
  'Bureau 14 and Rivage, with their Seasons (Specials included) and Episodes, are tracked only by Guests; Comète, which a User tracks too, is not; Phare is untracked');

update auth.users set email = 'd4@test.local', is_anonymous = false
  where id = '00000000-0000-0000-0000-0000000000d4';
select results_eq(
  $$ select media, seasons, episodes, untracked_media from private.guest_only_catalogue() $$,
  $$ values (1, 1, 2, 1) $$,
  'once Rivage''s Guest signs up, only Bureau 14 is tracked only by Guests');

delete from auth.users where id = '00000000-0000-0000-0000-0000000000d3';
select results_eq(
  $$ select media, seasons, episodes, untracked_media from private.guest_only_catalogue() $$,
  $$ values (0, 0, 0, 2) $$,
  'once Bureau 14''s Guest is deleted, it is left untracked, and Comète is still the User''s');

select ok(not exists (
    select 1 from information_schema.routines
     where routine_schema = 'public'
       and routine_name in ('guests_created_per_day', 'guest_only_catalogue')),
  'neither function is in public, so PostgREST serves neither');

select * from finish();
rollback;
