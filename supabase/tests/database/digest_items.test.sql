-- digest_items(users): the titles of each user's Daily Digest, exactly their Timeline's
-- « Aujourd'hui » (GLOSSARY.md: Daily Digest, Timeline), "today" being their own day, for
-- a page of users in one call. The
-- copy is seeded through apply_media_snapshot as production does, and the clock is pinned
-- through `app.now`.
-- Run with `supabase test db` (needs `supabase start`).
begin;
select plan(14);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000d1', 'alice@test.local'),
  ('00000000-0000-0000-0000-0000000000d2', 'bob@test.local'),
  ('00000000-0000-0000-0000-0000000000d3', 'tokyo@test.local'),
  ('00000000-0000-0000-0000-0000000000d4', 'la@test.local'),
  ('00000000-0000-0000-0000-0000000000d5', 'mars@test.local');
update public.profiles set timezone = 'Europe/Paris'
  where id in ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000d2');
update public.profiles set timezone = 'Asia/Tokyo'
  where id = '00000000-0000-0000-0000-0000000000d3';
update public.profiles set timezone = 'America/Los_Angeles'
  where id = '00000000-0000-0000-0000-0000000000d4';
update public.profiles set timezone = 'Mars/Olympus_Mons'
  where id = '00000000-0000-0000-0000-0000000000d5';

-- ============ The Catalogue copy ============
create function pg_temp.movie(p_tmdb_id integer, p_title text, p_release date)
returns uuid language sql as $$
  select (public.apply_media_snapshot(jsonb_build_object(
    'tmdb_id', p_tmdb_id, 'media_type', 'movie', 'title', p_title,
    'poster_path', null, 'backdrop_path', null, 'release_date', p_release, 'run', null))).id;
$$;

-- A Series. Unless given its Seasons: Season 1 with two Aired Episodes and a third airing
-- on 1 December, and a Special airing that day too.
create function pg_temp.series(
  p_tmdb_id integer, p_title text, p_run text default 'running',
  p_release date default '2026-11-01', p_seasons jsonb default null)
returns uuid language sql as $$
  select (public.apply_media_snapshot(jsonb_build_object(
    'tmdb_id', p_tmdb_id, 'media_type', 'tv', 'title', p_title,
    'poster_path', null, 'backdrop_path', null, 'release_date', p_release, 'run', p_run,
    'seasons', coalesce(p_seasons, $json$[
      {"season_number": 0, "name": "Épisodes spéciaux", "episodes": [
        {"episode_number": 1, "title": "Le making-of", "air_date": "2026-12-01"}]},
      {"season_number": 1, "name": "Saison 1", "episodes": [
        {"episode_number": 1, "title": "La relève", "air_date": "2026-11-01"},
        {"episode_number": 2, "title": "Salle 12", "air_date": "2026-11-08"},
        {"episode_number": 3, "title": "Minuit", "air_date": "2026-12-01"}]}
    ]$json$::jsonb)))).id;
$$;

-- A user's entry on a Media (Alice's unless said), with its Marks as [[season, episode], ...].
create function pg_temp.track(
  p_media uuid, p_status public.watch_status, p_marks jsonb default '[]',
  p_snoozed boolean default false,
  p_user uuid default '00000000-0000-0000-0000-0000000000d1',
  p_finished date default null)
returns uuid language plpgsql as $$
declare v_entry uuid;
begin
  insert into public.watch_entries (user_id, media_id, status, snoozed, finished_at)
  values (p_user, p_media, p_status, p_snoozed, p_finished)
  returning id into v_entry;
  insert into public.episode_progress (entry_id, season_number, episode_number, watched_at)
  select v_entry, (m->>0)::integer, (m->>1)::integer, '2026-11-20'
    from jsonb_array_elements(p_marks) as m;
  return v_entry;
end;
$$;

-- Alice, in Paris. Out on 1 December:
select pg_temp.track(pg_temp.movie(400001, 'Sortie du jour', '2026-12-01'), 'plan_to_watch');
select pg_temp.track(pg_temp.series(400002, 'Première du jour', 'unreleased', '2026-12-01', '[]'),
  'plan_to_watch');
select pg_temp.track(pg_temp.series(400003, 'À jour'), 'watching', '[[1,1],[1,2]]');
-- Not out on 1 December, or not for her:
select pg_temp.track(pg_temp.movie(400004, 'Film en pause', '2026-12-01'), 'plan_to_watch',
  p_snoozed => true);
select pg_temp.track(pg_temp.series(400005, 'En retard'), 'watching', '[[1,1]]');
select pg_temp.track(pg_temp.movie(400006, 'Demain', '2026-12-02'), 'plan_to_watch');
select pg_temp.track(pg_temp.movie(400007, 'Film vu', '2026-12-01'), 'completed');
select pg_temp.track(pg_temp.series(400008, 'Série abandonnée'), 'dropped', '[[1,1],[1,2]]');
select pg_temp.track(pg_temp.series(400009, 'Tout vu en cours', 'running', '2026-11-01', $json$[
    {"season_number": 1, "name": "Saison 1", "episodes": [
      {"episode_number": 1, "title": "Un", "air_date": "2026-11-01"}]}]$json$),
  'watching', '[[1,1]]');
-- Completed with Season 1 done; its Return is added to the copy further down.
select pg_temp.track(
  pg_temp.series(400010, 'De retour', 'running', '2026-10-01', $json$[
    {"season_number": 1, "name": "Saison 1", "episodes": [
      {"episode_number": 1, "title": "Un", "air_date": "2026-10-01"}]}]$json$),
  'completed', '[[1,1]]', p_finished => '2026-11-15');
-- Bob's, out the same day.
select pg_temp.track(pg_temp.movie(400011, 'Le film de Bob', '2026-12-01'), 'plan_to_watch',
  p_user => '00000000-0000-0000-0000-0000000000d2');

-- Tokyo, Los Angeles and an unknown zone each have a Movie out on 1 December and one on 2.
select pg_temp.track(pg_temp.movie(400020 + n, 'Le 1er ' || u.zone, '2026-12-01'),
         'plan_to_watch', p_user => u.id),
       pg_temp.track(pg_temp.movie(400030 + n, 'Le 2 ' || u.zone, '2026-12-02'),
         'plan_to_watch', p_user => u.id)
  from (values (1, 'Tokyo', '00000000-0000-0000-0000-0000000000d3'::uuid),
               (2, 'LA', '00000000-0000-0000-0000-0000000000d4'::uuid),
               (3, 'Mars', '00000000-0000-0000-0000-0000000000d5'::uuid)) as u(n, zone, id);

-- A user's Digest titles, as `kind title`, in order.
create function pg_temp.digest_of(p_user uuid) returns text language sql as $$
  select string_agg(d.kind || ' ' || d.title, ', ' order by d.title)
    from public.digest_items(array[p_user]) d;
$$;

-- 10:00 UTC on 1 December: 11:00 in Paris.
select set_config('app.now', '2026-12-01 10:00:00+00', true);
set local role service_role;

-- ============ Exactly the Timeline's « Aujourd'hui » ============
select is(pg_temp.digest_of('00000000-0000-0000-0000-0000000000d1'),
  'episode À jour, premiere Première du jour, release Sortie du jour',
  'a Movie out today, a Watchlist Premiere today and an up-to-date Series'' new Episode');
reset role;

select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}', true);
set local role authenticated;
create temp table alice_today as
  select * from public.timeline_items() t where t.date = '2026-12-01';
grant select on alice_today to service_role;
reset role;

set local role service_role;
select set_eq(
  $$ select entry_id, media_id, tmdb_id, media_type, title, poster_path, backdrop_path, kind,
            date, season_number, episode_number, episode_title
       from public.digest_items(array['00000000-0000-0000-0000-0000000000d1'::uuid]) $$,
  $$ select * from alice_today $$,
  'the Digest is the user''s timeline_items() dated today, row for row');

select is(
  (select count(*)::integer from public.digest_items(
                   array['00000000-0000-0000-0000-0000000000d1'::uuid]) d
    where d.title in ('Film en pause', 'Film vu', 'Série abandonnée', 'Tout vu en cours')), 0,
  'Paused, Completed and Dropped titles, and the undated « à jour », are not in the Digest');
select is(
  (select count(*)::integer from public.digest_items(
                   array['00000000-0000-0000-0000-0000000000d1'::uuid]) d
    where d.title = 'En retard'), 0,
  'an Episode airing today is not announced to a user behind on that Series');
select is(pg_temp.digest_of('00000000-0000-0000-0000-0000000000d2'), 'release Le film de Bob',
  'each user gets only their own titles');

-- ============ A page of users in one call ============
select set_eq(
  $$ select d.user_id, d.title
       from public.digest_items(array['00000000-0000-0000-0000-0000000000d1',
                                      '00000000-0000-0000-0000-0000000000d2']::uuid[]) d
      where d.kind = 'release' $$,
  $$ values ('00000000-0000-0000-0000-0000000000d1'::uuid, 'Sortie du jour'::text),
            ('00000000-0000-0000-0000-0000000000d2'::uuid, 'Le film de Bob'::text) $$,
  'one call reads a page of users, each row carrying its user');
select is(
  (select count(*)::integer from public.digest_items('{}'::uuid[])), 0,
  'an empty page reads nothing');
reset role;

-- ============ A Returning Series, on its Return day ============
select pg_temp.series(400010, 'De retour', 'running', '2026-10-01', $json$[
  {"season_number": 1, "name": "Saison 1", "episodes": [
    {"episode_number": 1, "title": "Un", "air_date": "2026-10-01"}]},
  {"season_number": 2, "name": "Saison 2", "episodes": [
    {"episode_number": 1, "title": "Reprise", "air_date": "2026-12-01"}]}]$json$);

set local role service_role;
select is(
  (select d.kind || ' S' || d.season_number || 'E' || d.episode_number
     from public.digest_items(
                   array['00000000-0000-0000-0000-0000000000d1'::uuid]) d
    where d.title = 'De retour'),
  'episode S2E1', 'a Returning Series is in the Digest on its Return day');

-- ============ Today is the user's own day ============
-- 16:00 UTC on 1 December is already 01:00 on 2 December in Tokyo.
select set_config('app.now', '2026-12-01 16:00:00+00', true);
select is(pg_temp.digest_of('00000000-0000-0000-0000-0000000000d3'), 'release Le 2 Tokyo',
  'past midnight in Tokyo, while still 1 December in UTC, Tokyo''s Digest is 2 December''s');
-- 05:00 UTC on 2 December is still 21:00 on 1 December in Los Angeles.
select set_config('app.now', '2026-12-02 05:00:00+00', true);
select is(pg_temp.digest_of('00000000-0000-0000-0000-0000000000d4'), 'release Le 1er LA',
  'before midnight in Los Angeles, already 2 December in UTC, LA''s Digest is 1 December''s');
-- 23:30 UTC on 1 December is 00:30 on 2 December in Paris.
select set_config('app.now', '2026-12-01 23:30:00+00', true);
select is(pg_temp.digest_of('00000000-0000-0000-0000-0000000000d5'), 'release Le 2 Mars',
  'a time zone that does not exist counts as Europe/Paris, as for who is due');
reset role;

-- ============ Clients can't call it ============
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select throws_ok(
  $$ select * from public.digest_items(array['00000000-0000-0000-0000-0000000000d1'::uuid]) $$,
  '42501', null, 'anon cannot call it');
reset role;

select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}', true);
set local role authenticated;
select throws_ok(
  $$ select * from public.digest_items(array['00000000-0000-0000-0000-0000000000d1'::uuid]) $$,
  '42501', null, 'a signed-in user cannot call it, not even for themselves');
select throws_ok(
  $$ select * from public.digest_items(array['00000000-0000-0000-0000-0000000000d2'::uuid]) $$,
  '42501', null, 'a signed-in user cannot read someone else''s Digest');
reset role;

select * from finish();
rollback;
