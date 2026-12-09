-- The scheduled sync: which Media due_media picks for each cadence, and Reopen, which
-- apply_media_snapshot performs when a new copy dates a Return after a user finished
-- (GLOSSARY.md: Returning, Return, Run, Completed, Special).
-- The copy is seeded and refreshed through apply_media_snapshot as service_role, as
-- sync-media does; entries and Marks are inserted as the owner.
-- Run with `supabase test db` (needs `supabase start`).
begin;
select plan(28);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@test.local'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@test.local'),
  ('00000000-0000-0000-0000-00000000000c', 'carol@test.local'),
  ('00000000-0000-0000-0000-00000000000d', 'dave@test.local');

-- ============ Reopen ============
-- Les Veilleurs, as first copied: two Seasons, the last Episode aired 2026-03-08.
set local role service_role;
create temporary table veilleurs on commit drop as
  select * from public.apply_media_snapshot($json${
    "tmdb_id": 200005, "media_type": "tv", "title": "Les Veilleurs",
    "poster_path": null, "backdrop_path": null, "release_date": "2025-11-01", "run": "running",
    "seasons": [
      {"season_number": 1, "name": "Saison 1", "episodes": [
        {"episode_number": 1, "title": "La relève", "air_date": "2025-11-01"},
        {"episode_number": 2, "title": "Salle 12", "air_date": "2025-11-08"}]},
      {"season_number": 2, "name": "Saison 2", "episodes": [
        {"episode_number": 1, "title": "Le retour", "air_date": "2026-03-01"},
        {"episode_number": 2, "title": "La nuit", "air_date": "2026-03-08"}]}
    ]}$json$::jsonb);
reset role;

-- Alice finished it on 2026-03-10 with Marks in both Seasons.
-- Bob Marked Season 1 only and called it Completed on 2026-03-20, after Season 2 had
-- aired: a "drop" from before Dropped existed.
-- Carol Marked Season 1, finished it on 2026-01-05, then Dropped it.
-- Dave is Watching it.
insert into public.watch_entries (id, user_id, media_id, status, started_at, finished_at) values
  ('00000000-0000-0000-0000-0000000000e3', '00000000-0000-0000-0000-00000000000c',
   (select id from veilleurs), 'dropped', '2025-11-04', '2026-01-05'),
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-00000000000a',
   (select id from veilleurs), 'completed', '2025-11-02', '2026-03-10'),
  ('00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-00000000000b',
   (select id from veilleurs), 'completed', '2025-11-03', '2026-03-20'),
  ('00000000-0000-0000-0000-0000000000e4', '00000000-0000-0000-0000-00000000000d',
   (select id from veilleurs), 'watching', '2025-11-05', null);
insert into public.episode_progress (entry_id, season_number, episode_number) values
  ('00000000-0000-0000-0000-0000000000e1', 1, 1), ('00000000-0000-0000-0000-0000000000e1', 1, 2),
  ('00000000-0000-0000-0000-0000000000e1', 2, 1), ('00000000-0000-0000-0000-0000000000e1', 2, 2),
  ('00000000-0000-0000-0000-0000000000e2', 1, 1), ('00000000-0000-0000-0000-0000000000e2', 1, 2),
  ('00000000-0000-0000-0000-0000000000e3', 1, 1), ('00000000-0000-0000-0000-0000000000e3', 1, 2),
  ('00000000-0000-0000-0000-0000000000e4', 1, 1);

create function pg_temp.entry(p_id uuid) returns public.watch_entries language sql as $$
  select * from public.watch_entries where id = p_id;
$$;

-- A refresh that announces a Season 3 with no date yet.
set local role service_role;
select public.apply_media_snapshot($json${
  "tmdb_id": 200005, "media_type": "tv", "title": "Les Veilleurs",
  "poster_path": null, "backdrop_path": null, "release_date": "2025-11-01", "run": "running",
  "seasons": [
    {"season_number": 1, "name": "Saison 1", "episodes": [
      {"episode_number": 1, "title": "La relève", "air_date": "2025-11-01"},
      {"episode_number": 2, "title": "Salle 12", "air_date": "2025-11-08"}]},
    {"season_number": 2, "name": "Saison 2", "episodes": [
      {"episode_number": 1, "title": "Le retour", "air_date": "2026-03-01"},
      {"episode_number": 2, "title": "La nuit", "air_date": "2026-03-08"}]},
    {"season_number": 3, "name": "Saison 3", "episodes": [
      {"episode_number": 1, "title": "Épisode 1", "air_date": null}]}
  ]}$json$::jsonb);
reset role;

select is((pg_temp.entry('00000000-0000-0000-0000-0000000000e1')).status::text, 'completed',
  'a later Season with no Air Date does not reopen');
select is((pg_temp.entry('00000000-0000-0000-0000-0000000000e2')).status::text, 'completed',
  'a later Season that aired before the user finished does not reopen');

-- A refresh that adds an Episode to Season 2, dated after both finished.
set local role service_role;
select public.apply_media_snapshot($json${
  "tmdb_id": 200005, "media_type": "tv", "title": "Les Veilleurs",
  "poster_path": null, "backdrop_path": null, "release_date": "2025-11-01", "run": "running",
  "seasons": [
    {"season_number": 1, "name": "Saison 1", "episodes": [
      {"episode_number": 1, "title": "La relève", "air_date": "2025-11-01"},
      {"episode_number": 2, "title": "Salle 12", "air_date": "2025-11-08"}]},
    {"season_number": 2, "name": "Saison 2", "episodes": [
      {"episode_number": 1, "title": "Le retour", "air_date": "2026-03-01"},
      {"episode_number": 2, "title": "La nuit", "air_date": "2026-03-08"},
      {"episode_number": 3, "title": "L'épilogue", "air_date": "2026-12-20"}]},
    {"season_number": 3, "name": "Saison 3", "episodes": [
      {"episode_number": 1, "title": "Épisode 1", "air_date": null}]}
  ]}$json$::jsonb);
reset role;

select is((pg_temp.entry('00000000-0000-0000-0000-0000000000e1')).status::text, 'completed',
  'a new Episode in a Season the user has Marks in does not reopen');
select is((pg_temp.entry('00000000-0000-0000-0000-0000000000e2')).status::text, 'watching',
  'a new Episode dated after the finish, in a Season above any the user Marked, reopens');

-- The Return: Season 3 is dated 2027-01-15.
set local role service_role;
select public.apply_media_snapshot($json${
  "tmdb_id": 200005, "media_type": "tv", "title": "Les Veilleurs",
  "poster_path": null, "backdrop_path": null, "release_date": "2025-11-01", "run": "running",
  "seasons": [
    {"season_number": 0, "name": "Épisodes spéciaux", "episodes": [
      {"episode_number": 1, "title": "Le making-of", "air_date": "2026-12-24"}]},
    {"season_number": 1, "name": "Saison 1", "episodes": [
      {"episode_number": 1, "title": "La relève", "air_date": "2025-11-01"},
      {"episode_number": 2, "title": "Salle 12", "air_date": "2025-11-08"}]},
    {"season_number": 2, "name": "Saison 2", "episodes": [
      {"episode_number": 1, "title": "Le retour", "air_date": "2026-03-01"},
      {"episode_number": 2, "title": "La nuit", "air_date": "2026-03-08"},
      {"episode_number": 3, "title": "L'épilogue", "air_date": "2026-12-20"}]},
    {"season_number": 3, "name": "Saison 3", "episodes": [
      {"episode_number": 1, "title": "Épisode 1", "air_date": "2027-01-15"}]}
  ]}$json$::jsonb);
reset role;

select is((pg_temp.entry('00000000-0000-0000-0000-0000000000e1')).status::text, 'watching',
  'a later Season dated after the user finished reopens a Completed Series');
select is((pg_temp.entry('00000000-0000-0000-0000-0000000000e1')).finished_at, null::date,
  'Reopen clears finished_at');
select is((pg_temp.entry('00000000-0000-0000-0000-0000000000e1')).started_at, date '2025-11-02',
  'Reopen keeps started_at');
select is(
  (select count(*)::int from public.episode_progress
    where entry_id = '00000000-0000-0000-0000-0000000000e1'), 4,
  'Reopen keeps the Marks');
select is((pg_temp.entry('00000000-0000-0000-0000-0000000000e3')).status::text, 'dropped',
  'a Dropped Series is never reopened, even by a later Season dated after its finish');
select is((pg_temp.entry('00000000-0000-0000-0000-0000000000e3')).finished_at, date '2026-01-05',
  'a Dropped entry keeps its dates through a refresh');
select is((pg_temp.entry('00000000-0000-0000-0000-0000000000e4')).status::text, 'watching',
  'a Watching entry is left as it was');
select is((pg_temp.entry('00000000-0000-0000-0000-0000000000e4')).started_at, date '2025-11-05',
  'a Watching entry keeps its dates');

-- Bureau 14: Alice Marked all of Season 1 and finished on 2026-06-01. A Special dated
-- later is not a Return, and neither is a Season 2 that aired before she finished.
set local role service_role;
create temporary table bureau on commit drop as
  select * from public.apply_media_snapshot($json${
    "tmdb_id": 200002, "media_type": "tv", "title": "Bureau 14",
    "poster_path": null, "backdrop_path": null, "release_date": "2025-01-10", "run": "ended",
    "seasons": [
      {"season_number": 1, "name": "Saison 1", "episodes": [
        {"episode_number": 1, "title": "Le premier jour", "air_date": "2025-01-10"}]}
    ]}$json$::jsonb);
reset role;
insert into public.watch_entries (id, user_id, media_id, status, started_at, finished_at) values
  ('00000000-0000-0000-0000-0000000000e5', '00000000-0000-0000-0000-00000000000a',
   (select id from bureau), 'completed', '2025-01-10', '2026-06-01');
insert into public.episode_progress (entry_id, season_number, episode_number) values
  ('00000000-0000-0000-0000-0000000000e5', 1, 1);

set local role service_role;
select public.apply_media_snapshot($json${
  "tmdb_id": 200002, "media_type": "tv", "title": "Bureau 14",
  "poster_path": null, "backdrop_path": null, "release_date": "2025-01-10", "run": "ended",
  "seasons": [
    {"season_number": 0, "name": "Épisodes spéciaux", "episodes": [
      {"episode_number": 1, "title": "Noël au bureau", "air_date": "2026-12-24"}]},
    {"season_number": 1, "name": "Saison 1", "episodes": [
      {"episode_number": 1, "title": "Le premier jour", "air_date": "2025-01-10"}]},
    {"season_number": 2, "name": "Saison 2", "episodes": [
      {"episode_number": 1, "title": "La fusion", "air_date": "2026-06-01"}]}
  ]}$json$::jsonb);
reset role;

select is((pg_temp.entry('00000000-0000-0000-0000-0000000000e5')).status::text, 'completed',
  'neither a Special nor a Season aired on or before the finish day reopens');

-- A Completed entry from before finished_at was recorded: the Return must be after today.
update public.watch_entries set finished_at = null
  where id = '00000000-0000-0000-0000-0000000000e5';
select set_config('app.now', '2026-06-02 12:00:00+00', true);
set local role service_role;
select public.apply_media_snapshot((select jsonb_set(
  to_jsonb(m) - 'id', '{seasons}', $json$[
    {"season_number": 1, "name": "Saison 1", "episodes": [
      {"episode_number": 1, "title": "Le premier jour", "air_date": "2025-01-10"}]},
    {"season_number": 2, "name": "Saison 2", "episodes": [
      {"episode_number": 1, "title": "La fusion", "air_date": "2026-06-01"}]}
  ]$json$::jsonb) from public.media m where tmdb_id = 200002));
reset role;
select is((pg_temp.entry('00000000-0000-0000-0000-0000000000e5')).status::text, 'completed',
  'without finished_at, a later Season that already aired does not reopen');

set local role service_role;
select public.apply_media_snapshot((select jsonb_set(
  to_jsonb(m) - 'id', '{seasons}', $json$[
    {"season_number": 1, "name": "Saison 1", "episodes": [
      {"episode_number": 1, "title": "Le premier jour", "air_date": "2025-01-10"}]},
    {"season_number": 2, "name": "Saison 2", "episodes": [
      {"episode_number": 1, "title": "La fusion", "air_date": "2026-06-01"},
      {"episode_number": 2, "title": "La suite", "air_date": "2026-06-10"}]}
  ]$json$::jsonb) from public.media m where tmdb_id = 200002));
reset role;
select is((pg_temp.entry('00000000-0000-0000-0000-0000000000e5')).status::text, 'watching',
  'without finished_at, a later Season airing after today reopens');
select set_config('app.now', '', true);

-- ============ Due: what the schedule refreshes ============
-- Tracked: every Media above (Les Veilleurs running, Bureau 14 ended) and the ones below.
set local role service_role;
create temporary table due_fixtures on commit drop as
  select (public.apply_media_snapshot(x)).id from (values
    ('{"tmdb_id": 200003, "media_type": "tv", "title": "Signal", "run": "unreleased"}'::jsonb),
    ('{"tmdb_id": 200007, "media_type": "tv", "title": "Annulée", "run": "canceled"}'),
    ('{"tmdb_id": 200008, "media_type": "tv", "title": "Sans Run", "run": null}'),
    ('{"tmdb_id": 200009, "media_type": "tv", "title": "Personne", "run": "running"}'),
    ('{"tmdb_id": 100002, "media_type": "movie", "title": "Comète", "release_date": "2026-12-25"}'),
    ('{"tmdb_id": 100007, "media_type": "movie", "title": "Projet sans titre", "release_date": null}'),
    ('{"tmdb_id": 100001, "media_type": "movie", "title": "Sortie", "release_date": "2026-11-01"}'),
    ('{"tmdb_id": 100003, "media_type": "movie", "title": "Aujourd''hui", "release_date": "2026-12-01"}')
  ) as s(x);
reset role;
-- A Series and a Movie copied before the copy kept a Run or synced_at.
insert into public.media (tmdb_id, media_type, title, synced_at, run) values
  (200010, 'tv', 'Ancienne série', null, 'ended'),
  (100010, 'movie', 'Ancien film', null, null);

insert into public.watch_entries (user_id, media_id, status)
  select '00000000-0000-0000-0000-00000000000b', id, 'plan_to_watch' from public.media
   where title <> 'Personne'
  on conflict (user_id, media_id) do nothing;

-- Every copy above was synced since the English (0045), which sync-media always fills.
-- Except one: a Movie already out, synced with no English, as the old sync-media wrote it.
update public.media set title_en = title where synced_at is not null;
set local role service_role;
select public.apply_media_snapshot(
  '{"tmdb_id": 100011, "media_type": "movie", "title": "Sans anglais", "release_date": "2026-10-01"}');
reset role;
insert into public.watch_entries (user_id, media_id, status)
  select '00000000-0000-0000-0000-00000000000b', id, 'plan_to_watch' from public.media
   where tmdb_id = 100011;

select set_config('app.now', '2026-12-01 12:00:00+00', true);
set local role service_role;
select is(
  array(select m.title from public.due_media('nightly') d(id) join public.media m on m.id = d.id
         order by m.title),
  array['Ancien film', 'Ancienne série', 'Aujourd''hui', 'Comète', 'Les Veilleurs',
        'Projet sans titre', 'Sans anglais', 'Sans Run', 'Signal'],
  'nightly: tracked Unreleased or Running Series, Movies not out yet or undated, anything never synced, and any copy with no English');
select is(
  array(select m.title from public.due_media('weekly') d(id) join public.media m on m.id = d.id
         order by m.title),
  array['Annulée', 'Bureau 14'],
  'weekly: tracked Ended and Canceled Series');
select is(
  (select count(*)::int from public.due_media('nightly') d(id)
     join public.media m on m.id = d.id where m.title = 'Personne'),
  0, 'a Media nobody tracks is never due');
select is(
  (select array_agg(m.title order by m.title) from public.due_media('nightly') d(id)
     join public.media m on m.id = d.id where m.title in ('Sortie')),
  null, 'a Movie already out is not due');
select is(
  (select array_agg(title order by title) from (
     select m.title from public.due_media('nightly') with ordinality as d(id, n)
       join public.media m on m.id = d.id order by d.n limit 2) first_two),
  array['Ancien film', 'Ancienne série'], 'Media never synced come first');
select is(
  (select m.title from public.due_media('nightly') with ordinality as d(id, n)
     join public.media m on m.id = d.id order by d.n offset 2 limit 1),
  'Sans anglais', 'then the copies with no English, before the ones only changing');
select public.apply_media_snapshot(
  '{"tmdb_id": 100011, "media_type": "movie", "title": "Sans anglais", "title_en": "No English",
    "release_date": "2026-10-01"}');
select is(
  (select count(*)::int from public.due_media('nightly') d(id)
     join public.media m on m.id = d.id where m.tmdb_id = 100011),
  0, 'once refreshed with its English, a Movie already out is no longer due');
select throws_ok($$ select public.due_media('hourly') $$, 'P0001', 'bad_cadence',
  'an unknown cadence is refused');
reset role;

-- ============ Only the server picks or applies ============
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ select public.due_media('nightly') $$, '42501', null,
  'a signed-in user cannot list due Media');
reset role;

select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select throws_ok($$ select public.due_media('nightly') $$, '42501', null,
  'anon cannot list due Media');
reset role;

-- ============ The schedule ============
select is(
  (select schedule from cron.job where jobname = 'watchline-sync-nightly'), '0 2 * * *',
  'the nightly sync runs at 02:00 UTC, before the first Daily Digest hour in Europe');
select is(
  (select schedule from cron.job where jobname = 'watchline-sync-weekly'), '0 3 * * 1',
  'the weekly sync runs on Monday at 03:00 UTC');
select ok(
  (select command like '%sync-media%"cadence": "nightly"%' from cron.job
    where jobname = 'watchline-sync-nightly'),
  'the nightly job asks sync-media for the nightly cadence');

select * from finish();
rollback;
