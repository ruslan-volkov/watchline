-- last_activity_at: the last time the owner watched something on a Watch Entry (a Mark or
-- an Unmark) or changed its Status (GLOSSARY.md: Activity). Rating, notes, Paused and
-- dates don't move it.
-- now() is fixed for the whole test transaction, so each check first sets the entry's
-- last_activity_at back to an old instant as the owner, then acts as the user, then reads
-- whether it is now() again (moved) or still the old instant (not moved).
-- Run with `supabase test db` (needs `supabase start`).
begin;
select plan(19);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@test.local');
update public.profiles set timezone = 'Europe/Paris'
  where id = '00000000-0000-0000-0000-00000000000a';
select set_config('app.now', '2026-12-01 12:00:00+00', true);

-- Bureau 14: Ended, three Episodes, all Aired.
set local role service_role;
create temporary table bureau on commit drop as
  select * from public.apply_media_snapshot($json${
    "tmdb_id": 200002, "media_type": "tv", "title": "Bureau 14",
    "poster_path": null, "backdrop_path": null, "release_date": "2025-01-10", "run": "ended",
    "seasons": [
      {"season_number": 1, "name": "Saison 1", "episodes": [
        {"episode_number": 1, "title": "Le premier jour", "air_date": "2025-01-10"},
        {"episode_number": 2, "title": "La dernière réunion", "air_date": "2025-01-17"},
        {"episode_number": 3, "title": "Le pot de départ", "air_date": "2025-01-24"}]}
    ]}$json$::jsonb);
-- Les Veilleurs: Ended, four Episodes, all Aired, untracked.
create temporary table veilleurs on commit drop as
  select * from public.apply_media_snapshot($json${
    "tmdb_id": 200005, "media_type": "tv", "title": "Les Veilleurs",
    "poster_path": null, "backdrop_path": null, "release_date": "2025-11-01", "run": "ended",
    "seasons": [
      {"season_number": 1, "name": "Saison 1", "episodes": [
        {"episode_number": 1, "title": "La relève", "air_date": "2025-11-01"},
        {"episode_number": 2, "title": "Salle 12", "air_date": "2025-11-08"},
        {"episode_number": 3, "title": "Minuit", "air_date": "2025-11-15"},
        {"episode_number": 4, "title": "L'aube", "air_date": "2025-11-22"}]}
    ]}$json$::jsonb);
reset role;
grant select on bureau, veilleurs to authenticated;

-- Alice's entry on Bureau 14: Watching, S1E1 Marked, last active long ago.
insert into public.watch_entries (id, user_id, media_id, status, started_at) values
  ('11111111-1111-1111-1111-11111111111a', '00000000-0000-0000-0000-00000000000a',
   (select id from bureau), 'watching', '2025-02-01');
insert into public.episode_progress (entry_id, season_number, episode_number, watched_at) values
  ('11111111-1111-1111-1111-11111111111a', 1, 1, '2025-02-01');

-- Puts Alice's entry back to an old last_activity_at, as the owner.
create function pg_temp.age_entry() returns void language sql security definer as $$
  update public.watch_entries set last_activity_at = '2020-01-01 00:00:00+00'
   where id = '11111111-1111-1111-1111-11111111111a';
$$;

-- Whether Alice's entry moved to now() since it was aged.
create function pg_temp.moved() returns boolean language sql security definer as $$
  select last_activity_at = now() from public.watch_entries
   where id = '11111111-1111-1111-1111-11111111111a';
$$;

-- ============ Moves ============
select pg_temp.age_entry();
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
select public.set_status((select id from bureau), 'plan_to_watch');
reset role;
select ok(pg_temp.moved(), 'a Status change moves last_activity_at');
-- Back to Watching for the Mark checks.
select public.set_status((select id from bureau), 'watching');

select pg_temp.age_entry();
set local role authenticated;
select public.mark_episodes((select id from bureau), '[{"season_number": 1, "episode_number": 2}]');
reset role;
select ok(pg_temp.moved(), 'a Mark moves last_activity_at');

select pg_temp.age_entry();
set local role authenticated;
select public.unmark_episodes((select id from bureau), '[{"season_number": 1, "episode_number": 2}]');
reset role;
select ok(pg_temp.moved(), 'an Unmark moves last_activity_at');

-- ============ Doesn't move ============
select pg_temp.age_entry();
set local role authenticated;
select public.update_entry('11111111-1111-1111-1111-11111111111a', '{"rating": 4}');
reset role;
select ok(not pg_temp.moved(), 'a Rating doesn''t move last_activity_at');

set local role authenticated;
select public.update_entry('11111111-1111-1111-1111-11111111111a', '{"notes": "Culte."}');
reset role;
select ok(not pg_temp.moved(), 'notes don''t move last_activity_at');

set local role authenticated;
select public.update_entry('11111111-1111-1111-1111-11111111111a', '{"snoozed": true}');
reset role;
select ok(not pg_temp.moved(), 'Pausing doesn''t move last_activity_at');

set local role authenticated;
select public.update_entry('11111111-1111-1111-1111-11111111111a', '{"snoozed": false}');
reset role;
select ok(not pg_temp.moved(), 'unpausing doesn''t move last_activity_at');

-- No function changes a date without a Status; whatever writes one, it isn't Activity.
update public.watch_entries set started_at = '2025-03-01', finished_at = '2025-04-01'
 where id = '11111111-1111-1111-1111-11111111111a';
select ok(not pg_temp.moved(), 'a date change doesn''t move last_activity_at');

set local role authenticated;
select public.set_status((select id from bureau), 'watching');
reset role;
select ok(not pg_temp.moved(), 'setting the Status it already has doesn''t move last_activity_at');

-- ============ One transaction, many Marks ============
select pg_temp.age_entry();
set local role authenticated;
select lives_ok($$
  select public.mark_episodes((select id from bureau),
    '[{"season_number": 1, "episode_number": 2}, {"season_number": 1, "episode_number": 3}]')
$$, 'a Cascade of many Marks succeeds');
reset role;
select ok(pg_temp.moved(), 'a Cascade moves last_activity_at to its moment');

-- Marking an untracked Series creates its entry and its Marks in one call.
set local role authenticated;
select lives_ok($$
  select public.mark_episodes((select id from veilleurs),
    '[{"season_number": 1, "episode_number": 1}, {"season_number": 1, "episode_number": 2},
      {"season_number": 1, "episode_number": 3}]')
$$, 'an entry and its Marks arriving in one transaction succeed');
reset role;
select is(
  (select array_agg(e.last_activity_at) from public.watch_entries e
    where e.user_id = '00000000-0000-0000-0000-00000000000a'
      and e.media_id = (select id from veilleurs)),
  array[now()],
  'the new entry holds a single timestamp: that moment');
select is(
  (select count(*)::int from public.episode_progress p
     join public.watch_entries e on e.id = p.entry_id
    where e.media_id = (select id from veilleurs)),
  3, 'with all its Marks');

-- ============ Existing entries ============
-- Replays the migration as applied (Supabase keeps its statements) over an entry from
-- before it: the column and its triggers go, Bob's entry is written, the migration runs.
select col_not_null('public', 'watch_entries', 'last_activity_at', 'last_activity_at is never null');

alter table public.watch_entries drop column last_activity_at;
drop function private.status_change_moves_last_activity() cascade;
drop function private.marks_move_last_activity() cascade;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000b', 'bob@test.local');
insert into public.watch_entries (id, user_id, media_id, status, started_at, created_at, updated_at)
values ('22222222-2222-2222-2222-22222222222b', '00000000-0000-0000-0000-00000000000b',
        (select id from bureau), 'watching', '2024-05-01', '2024-04-01 08:00:00+00',
        '2024-05-01 20:30:00+00');

create function pg_temp.replay_migration() returns void language plpgsql as $$
declare v_statement text;
begin
  for v_statement in
    select s.statement
      from supabase_migrations.schema_migrations m,
           unnest(m.statements) with ordinality s(statement, n)
     where m.name = 'watch_entries_last_activity_at'
     order by s.n
  loop
    execute v_statement;
  end loop;
end;
$$;
select lives_ok('select pg_temp.replay_migration()', 'the migration runs over existing entries');

select is(
  (select last_activity_at from public.watch_entries where id = '22222222-2222-2222-2222-22222222222b'),
  '2024-05-01 20:30:00+00'::timestamptz,
  'an existing entry starts at its updated_at');
select is(
  (select updated_at from public.watch_entries where id = '22222222-2222-2222-2222-22222222222b'),
  '2024-05-01 20:30:00+00'::timestamptz,
  'and keeps its updated_at: filling it isn''t an edit');

insert into public.watch_entries (user_id, media_id, status)
values ('00000000-0000-0000-0000-00000000000b', (select id from veilleurs), 'plan_to_watch');
select is(
  (select last_activity_at from public.watch_entries
    where user_id = '00000000-0000-0000-0000-00000000000b' and media_id = (select id from veilleurs)),
  now(), 'a new entry starts at now()');

select * from finish();
rollback;
