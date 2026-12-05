-- timeline_items(): what's coming up for the signed-in user (GLOSSARY.md: Timeline, Catch-up,
-- Next Episode, Paused, Returning, Special). Every case is one Media tracked by Alice, so
-- each assertion reads the rows of one title. The copy is seeded through
-- apply_media_snapshot as production does, and the clock is pinned through `app.now`.
-- Run with `supabase test db` (needs `supabase start`).
begin;
select plan(28);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000007a', 'alice@test.local'),
  ('00000000-0000-0000-0000-00000000007b', 'bob@test.local');
update public.profiles set timezone = 'Europe/Paris'
  where id in ('00000000-0000-0000-0000-00000000007a', '00000000-0000-0000-0000-00000000007b');

-- 1 December in Paris.
select set_config('app.now', '2026-12-01 10:00:00+00', true);

-- ============ The Catalogue copy ============
-- A Movie, through apply_media_snapshot.
create function pg_temp.movie(p_tmdb_id integer, p_title text, p_release date)
returns uuid language sql as $$
  select (public.apply_media_snapshot(jsonb_build_object(
    'tmdb_id', p_tmdb_id, 'media_type', 'movie', 'title', p_title,
    'poster_path', null, 'backdrop_path', null, 'release_date', p_release, 'run', null))).id;
$$;

-- A Series. Unless given its Seasons: a Special airing today, three Episodes in Season 1
-- (two Aired, one tomorrow), and Season 2 with one dated Episode and one undated.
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
        {"episode_number": 3, "title": "Minuit", "air_date": "2026-12-02"}]},
      {"season_number": 2, "name": "Saison 2", "episodes": [
        {"episode_number": 1, "title": "Le retour", "air_date": "2026-12-20"},
        {"episode_number": 2, "title": "Sans date", "air_date": null}]}
    ]$json$::jsonb)))).id;
$$;

-- Alice's (or Bob's) entry on a Media, with its Marks as [[season, episode], ...].
create function pg_temp.track(
  p_media uuid, p_status public.watch_status, p_marks jsonb default '[]',
  p_snoozed boolean default false,
  p_user uuid default '00000000-0000-0000-0000-00000000007a',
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

-- Plan to Watch.
select pg_temp.track(pg_temp.movie(300001, 'Comète', '2026-12-10'), 'plan_to_watch');
select pg_temp.track(pg_temp.movie(300002, 'Sans sortie', null), 'plan_to_watch');
select pg_temp.track(pg_temp.series(300003, 'Première', 'unreleased', '2026-12-05', '[]'),
  'plan_to_watch');
select pg_temp.track(pg_temp.series(300004, 'Première non datée', 'unreleased', null, '[]'),
  'plan_to_watch');
-- Watching.
select pg_temp.track(pg_temp.series(300010, 'Rien de vu'), 'watching');
select pg_temp.track(pg_temp.series(300011, 'En retard'), 'watching', '[[1,1]]');
select pg_temp.track(pg_temp.series(300012, 'À jour'), 'watching', '[[1,1],[1,2]]');
select pg_temp.track(pg_temp.series(300013, 'Sauté'), 'watching', '[[1,3]]');
select pg_temp.track(pg_temp.series(300014, 'Sans date d''épisode'), 'watching',
  '[[1,1],[2,1]]');
select pg_temp.track(pg_temp.series(300015, 'Spécial seul'), 'watching', '[[0,1]]');
select pg_temp.track(pg_temp.series(300016, 'Plus listé'), 'watching', '[[1,1],[5,1]]');
select pg_temp.track(pg_temp.series(300017, 'Tout vu en cours'), 'watching',
  '[[1,1],[1,2],[1,3],[2,1],[2,2]]');
select pg_temp.track(pg_temp.series(300018, 'Tout vu terminée', 'ended'), 'watching',
  '[[1,1],[1,2],[1,3],[2,1],[2,2]]');
select pg_temp.track(pg_temp.movie(300019, 'Film en cours', '2026-11-20'), 'watching');
-- Left out.
select pg_temp.track(pg_temp.movie(300020, 'Film en pause', '2026-12-03'), 'plan_to_watch',
  p_snoozed => true);
select pg_temp.track(pg_temp.series(300021, 'Série en pause'), 'watching', '[[1,1]]',
  p_snoozed => true);
select pg_temp.track(pg_temp.movie(300022, 'Film vu', '2026-11-20'), 'completed');
select pg_temp.track(pg_temp.series(300023, 'Série abandonnée'), 'dropped', '[[1,1]]');
select pg_temp.track(pg_temp.series(300024, 'Série terminée'), 'completed',
  '[[1,1],[1,2],[1,3],[2,1],[2,2]]', p_finished => '2026-11-20');
-- Bob's.
select pg_temp.track(pg_temp.movie(300030, 'Le film de Bob', '2026-12-10'), 'plan_to_watch',
  p_user => '00000000-0000-0000-0000-00000000007b');

-- Returning: Completed on 15 November with Season 1 done; the copy then dates Season 2.
select pg_temp.track(
  pg_temp.series(300040, 'De retour', 'running', '2026-10-01', $json$[
    {"season_number": 1, "name": "Saison 1", "episodes": [
      {"episode_number": 1, "title": "Un", "air_date": "2026-10-01"},
      {"episode_number": 2, "title": "Deux", "air_date": "2026-10-08"}]}]$json$),
  'completed', '[[1,1],[1,2]]', p_finished => '2026-11-15');

-- One title's rows, as `kind date SxEy`, in order; null when it has none.
create function pg_temp.items_of(p_title text) returns text language sql as $$
  select string_agg(
           concat_ws(' ', t.kind, coalesce(t.date::text, 'undated'),
             case when t.season_number is not null
                  then format('S%sE%s', t.season_number, t.episode_number) end),
           ', ' order by t.date, t.season_number, t.episode_number)
    from public.timeline_items() t where t.title = p_title;
$$;

select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000007a","role":"authenticated"}', true);
set local role authenticated;

-- ============ Plan to Watch: the Release Date or the Premiere ============
select is(pg_temp.items_of('Comète'), 'release 2026-12-10', 'a Movie at its Release Date');
select is(pg_temp.items_of('Sans sortie'), 'release undated', 'a Movie with no Release Date is undated');
select is(pg_temp.items_of('Première'), 'premiere 2026-12-05', 'a Watchlist Series at its Premiere');
select is(pg_temp.items_of('Première non datée'), 'premiere undated',
  'a Watchlist Series with no Premiere is undated');

-- ============ Watching: the Next Episode only ============
select is(pg_temp.items_of('Rien de vu'), 'episode 2026-11-01 S1E1',
  'nothing Marked: the first Episode');
select is(pg_temp.items_of('En retard'), 'episode 2026-11-08 S1E2',
  'behind: the Next Episode, not the one airing tomorrow');
select is(pg_temp.items_of('À jour'), 'episode 2026-12-02 S1E3',
  'up to date: the Episode still to air');
select is(pg_temp.items_of('Sauté'), 'episode 2026-12-20 S2E1',
  'a skipped Episode does not come back: the next one, in a later Season');
select is(pg_temp.items_of('Sans date d''épisode'), 'episode undated S2E2',
  'a Next Episode with no Air Date is undated');
select is(pg_temp.items_of('Spécial seul'), 'episode 2026-11-01 S1E1',
  'a Special neither moves the Next Episode nor shows, even airing today');
select is(pg_temp.items_of('Plus listé'), 'episode 2026-11-08 S1E2',
  'a Mark on an Episode the copy no longer lists does not count');
select is(pg_temp.items_of('Tout vu en cours'), 'episode undated',
  'caught up on a Running Series: an undated « à jour » item');
select is(pg_temp.items_of('Tout vu terminée'), null,
  'caught up on an Ended Series: nothing');
select is(pg_temp.items_of('Film en cours'), null, 'a Movie being Watched is not an item');

select is(
  (select t.episode_title from public.timeline_items() t where t.title = 'En retard'),
  'Salle 12', 'an Episode item carries its title');
select ok(
  (select bool_and(t.entry_id = e.id and t.media_id = e.media_id and t.media_type = m.media_type
                   and t.tmdb_id = m.tmdb_id)
     from public.timeline_items() t
     join public.watch_entries e on e.id = t.entry_id
     join public.media m on m.id = e.media_id),
  'each item names its entry and its Media');

-- ============ Left out ============
select is(pg_temp.items_of('Film en pause'), null, 'a Paused Movie is left out');
select is(pg_temp.items_of('Série en pause'), null, 'a Paused Series is left out');
select is(pg_temp.items_of('Film vu'), null, 'a Completed Movie is left out');
select is(pg_temp.items_of('Série abandonnée'), null, 'a Dropped Series is left out');
select is(pg_temp.items_of('Série terminée'), null, 'a Completed Series is left out');
select is(pg_temp.items_of('Le film de Bob'), null, 'another user''s entries are left out');
select is((select count(*)::integer from public.timeline_items() t where t.season_number = 0), 0,
  'no Special is ever an item');
select is(pg_temp.items_of('De retour'), null, 'Completed, before its Return is in the copy');
reset role;

-- ============ Returning: the new Season's first Episode, on its Return day ============
select pg_temp.series(300040, 'De retour', 'running', '2026-10-01', $json$[
  {"season_number": 1, "name": "Saison 1", "episodes": [
    {"episode_number": 1, "title": "Un", "air_date": "2026-10-01"},
    {"episode_number": 2, "title": "Deux", "air_date": "2026-10-08"}]},
  {"season_number": 2, "name": "Saison 2", "episodes": [
    {"episode_number": 1, "title": "Reprise", "air_date": "2026-12-01"},
    {"episode_number": 2, "title": "Suite", "air_date": "2026-12-08"}]}]$json$);

set local role authenticated;
select is(pg_temp.items_of('De retour'), 'episode 2026-12-01 S2E1',
  'a Returning Series shows its new Season''s first Episode on its Return day');
reset role;

-- ============ Who can call it ============
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select throws_ok('select * from public.timeline_items()', '42501', null, 'anon cannot call it');
reset role;

-- Alice and Bob are friends, and Alice's activity is visible: the policies let Bob read her
-- Watch Entries and Marks, but her items are still not his.
insert into public.friendships (user_id, friend_id, status) values
  ('00000000-0000-0000-0000-00000000007a', '00000000-0000-0000-0000-00000000007b', 'accepted');

select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000007b","role":"authenticated"}', true);
set local role authenticated;
select ok(exists (select 1 from public.watch_entries
                   where user_id = '00000000-0000-0000-0000-00000000007a'),
  'Bob can read his friend Alice''s Watch Entries');
select is((select string_agg(t.title, ', ') from public.timeline_items() t), 'Le film de Bob',
  'Bob sees only his own items, not his visible friend''s');
reset role;

select * from finish();
rollback;
