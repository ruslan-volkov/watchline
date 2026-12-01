-- The server-side Catalogue copy: only the sync (service role) writes Media, through
-- apply_media_snapshot and record_media_sync_failure; signed-in users only read it.
-- Run with `supabase test db` (needs `supabase start`).
begin;
select plan(25);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@test.local');

-- ============ The sync's role writes the copy ============
set local role service_role;

create temporary table applied on commit drop as
  select * from public.apply_media_snapshot(
    '{"tmdb_id": 100002, "media_type": "movie", "title": "Comète",
      "poster_path": "https://image.example/comete.jpg", "backdrop_path": null,
      "release_date": "2026-12-02", "run": null}'::jsonb);

select is((select title from applied), 'Comète', 'apply returns the Media it wrote');
select is((select synced_at from applied), now(), 'a snapshot stamps synced_at');
select is(
  (select row(title, poster_path, release_date, run)::text from public.media
    where tmdb_id = 100002 and media_type = 'movie'),
  row('Comète', 'https://image.example/comete.jpg', date '2026-12-02', null::public.media_run)::text,
  'the copy holds the title, poster, Release Date and Run');

select is(
  (select id from public.apply_media_snapshot(
    '{"tmdb_id": 100002, "media_type": "movie", "title": "Comète (version longue)",
      "poster_path": null, "backdrop_path": null, "release_date": null, "run": null}'::jsonb)),
  (select id from applied),
  'applying the same Media again keeps its id');
select is(
  (select row(title, poster_path, release_date)::text from public.media
    where tmdb_id = 100002 and media_type = 'movie'),
  row('Comète (version longue)', null::text, null::date)::text,
  'a later snapshot replaces the copy, including values that went away');
select is((select count(*)::int from public.media where tmdb_id = 100002), 1,
  'applying twice never duplicates the Media');

select is(
  (select run from public.apply_media_snapshot(
    '{"tmdb_id": 200003, "media_type": "tv", "title": "Signal", "poster_path": null,
      "backdrop_path": null, "release_date": "2026-12-03", "run": "unreleased"}'::jsonb)),
  'unreleased'::public.media_run,
  'a Series is stored with its Run');
select throws_ok(
  $$ select public.apply_media_snapshot(
       '{"tmdb_id": 200099, "media_type": "tv", "title": "X", "run": "airing"}'::jsonb) $$,
  '22P02', null, 'a Run outside the enum is refused');
reset role;

-- An old copy, to see what a failure keeps.
update public.media set synced_at = '2026-01-01 00:00+00' where tmdb_id = 100002;

set local role service_role;
create temporary table failed on commit drop as
  select * from public.record_media_sync_failure(100002, 'movie', 'TMDB 503 on /movie/100002');
select is((select title from failed), 'Comète (version longue)', 'a failure keeps the previous copy');
select is((select synced_at from failed), '2026-01-01 00:00+00'::timestamptz,
  'a failure keeps the previous synced_at');
select is((select row(sync_error, sync_failed_at)::text from failed),
  row('TMDB 503 on /movie/100002', now())::text,
  'a failure records the error and when it happened');
select is(
  (select id from public.record_media_sync_failure(100099, 'movie', 'not found')),
  null, 'a failure for a Media with no copy returns nothing');
select is((select count(*)::int from public.media where tmdb_id = 100099), 0,
  'a failure never creates a copy');

select is(
  (select row(sync_error, sync_failed_at, synced_at)::text from public.apply_media_snapshot(
    '{"tmdb_id": 100002, "media_type": "movie", "title": "Comète", "poster_path": null,
      "backdrop_path": null, "release_date": "2026-12-02", "run": null}'::jsonb)),
  row(null::text, null::timestamptz, now())::text,
  'a successful sync clears the last error');

select throws_ok($$ insert into public.media (tmdb_id, media_type, title) values (1, 'movie', 'x') $$,
  '42501', null, 'the sync writes only through the snapshot functions, not the table');
reset role;

-- ============ Signed-in users read the copy and nothing more ============
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;

select is((select title from public.media where tmdb_id = 100002), 'Comète',
  'a signed-in user reads the copy');
select throws_ok(
  $$ insert into public.media (tmdb_id, media_type, title) values (100003, 'movie', 'Fake') $$,
  '42501', null, 'a signed-in user cannot add a Media');
select throws_ok($$ update public.media set title = 'Hijacked' where tmdb_id = 100002 $$,
  '42501', null, 'a signed-in user cannot change a Media');
select throws_ok($$ delete from public.media where tmdb_id = 100002 $$,
  '42501', null, 'a signed-in user cannot delete a Media');
select throws_ok(
  $$ select public.apply_media_snapshot('{"tmdb_id": 100002, "media_type": "movie", "title": "Hijacked"}'::jsonb) $$,
  '42501', null, 'a signed-in user cannot apply a snapshot');
select throws_ok($$ select public.record_media_sync_failure(100002, 'movie', 'x') $$,
  '42501', null, 'a signed-in user cannot record a failure');
reset role;

select is((select title from public.media where tmdb_id = 100002), 'Comète',
  'the copy is unchanged after the refused writes');

-- ============ Anonymous callers get nothing ============
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select throws_ok(
  $$ select public.apply_media_snapshot('{"tmdb_id": 1, "media_type": "movie", "title": "x"}'::jsonb) $$,
  '42501', null, 'anonymous callers cannot apply a snapshot');
select throws_ok($$ select public.record_media_sync_failure(100002, 'movie', 'x') $$,
  '42501', null, 'anonymous callers cannot record a failure');
reset role;

select is(
  (select coalesce(string_agg(privilege_type, ',' order by privilege_type), '')
     from information_schema.role_table_grants
    where grantee = 'authenticated' and table_schema = 'public' and table_name = 'media'),
  'SELECT',
  'signed-in users hold SELECT on media and nothing else');

select * from finish();
rollback;
