-- A Watch Entry's last_activity_at: the latest Mark, Unmark or Status change, which orders
-- Activity (GLOSSARY.md: Activity, Mark, Unmark, Cascade, Paused). Tests act as a
-- signed-in user through the entry functions, as the app does, and seed the copy through
-- apply_media_snapshot. now() is fixed for the whole transaction, so before each action
-- the entry is set back to an old moment (as the table owner) and a move shows as now().
-- Run with `supabase test db` (needs `supabase start`).
begin;
select plan(20);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@test.local');

-- ============ The Catalogue copy ============
-- Bureau 14 and Les Veilleurs: Ended, every Episode Aired. Comète: a Movie.
set local role service_role;
create temporary table bureau on commit drop as
  select * from public.apply_media_snapshot($json${
    "tmdb_id": 300001, "media_type": "tv", "title": "Bureau 14",
    "poster_path": null, "backdrop_path": null, "release_date": "2025-01-10", "run": "ended",
    "seasons": [
      {"season_number": 1, "name": "Saison 1", "episodes": [
        {"episode_number": 1, "title": "Le premier jour", "air_date": "2025-01-10"},
        {"episode_number": 2, "title": "La réunion", "air_date": "2025-01-17"},
        {"episode_number": 3, "title": "Le séminaire", "air_date": "2025-01-24"},
        {"episode_number": 4, "title": "Le dernier jour", "air_date": "2025-01-31"}]}
    ]}$json$::jsonb);
create temporary table veilleurs on commit drop as
  select * from public.apply_media_snapshot($json${
    "tmdb_id": 300002, "media_type": "tv", "title": "Les Veilleurs",
    "poster_path": null, "backdrop_path": null, "release_date": "2025-03-01", "run": "ended",
    "seasons": [
      {"season_number": 1, "name": "Saison 1", "episodes": [
        {"episode_number": 1, "title": "La relève", "air_date": "2025-03-01"},
        {"episode_number": 2, "title": "Salle 12", "air_date": "2025-03-08"},
        {"episode_number": 3, "title": "Minuit", "air_date": "2025-03-15"},
        {"episode_number": 4, "title": "L'aube", "air_date": "2025-03-22"},
        {"episode_number": 5, "title": "Relève", "air_date": "2025-03-29"}]}
    ]}$json$::jsonb);
create temporary table comete on commit drop as
  select * from public.apply_media_snapshot($json${
    "tmdb_id": 300003, "media_type": "movie", "title": "Comète",
    "poster_path": null, "backdrop_path": null, "release_date": "2025-01-01", "run": null
    }$json$::jsonb);
reset role;
grant select on bureau, veilleurs, comete to authenticated;

-- alice's entry on a Media, as `media` is one of the temporary tables above.
create function pg_temp.entry_on(p_media uuid) returns uuid language sql as $$
  select id from public.watch_entries
   where user_id = '00000000-0000-0000-0000-00000000000a' and media_id = p_media;
$$;

-- Sets the entry back to a moment long before this transaction.
create function pg_temp.age(p_media uuid) returns void language sql as $$
  update public.watch_entries set last_activity_at = '2020-01-01 00:00:00+00'
   where id = pg_temp.entry_on(p_media);
$$;

create function pg_temp.last_activity(p_media uuid) returns timestamptz language sql as $$
  select last_activity_at from public.watch_entries where id = pg_temp.entry_on(p_media);
$$;


select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);

-- ============ An entry and its first Marks, in one transaction ============
set local role authenticated;
select lives_ok($$ select public.mark_episodes((select id from bureau),
    '[{"season_number": 1, "episode_number": 1}]') $$,
  'a Mark that creates its entry succeeds');
select is(pg_temp.last_activity((select id from bureau)), now(),
  'an entry created by a Mark starts at that moment');
reset role;

-- ============ A Cascade of many Marks ============
set local role authenticated;
select lives_ok($$ select public.mark_episodes((select id from veilleurs),
    '[{"season_number": 1, "episode_number": 1}, {"season_number": 1, "episode_number": 2},
      {"season_number": 1, "episode_number": 3}, {"season_number": 1, "episode_number": 4}]') $$,
  'a Cascade of many Marks on a new entry succeeds');
select is(pg_temp.last_activity((select id from veilleurs)), now(),
  'a Cascade leaves a single timestamp, the moment it was Marked');
reset role;

-- ============ Mark ============
select pg_temp.age((select id from bureau));
set local role authenticated;
select public.mark_episodes((select id from bureau), '[{"season_number": 1, "episode_number": 2}]');
select is(pg_temp.last_activity((select id from bureau)), now(), 'a Mark moves it');
reset role;

select pg_temp.age((select id from bureau));
set local role authenticated;
select public.mark_episodes((select id from bureau), '[{"season_number": 1, "episode_number": 2}]');
select is(pg_temp.last_activity((select id from bureau)), '2020-01-01 00:00:00+00'::timestamptz,
  'Marking an Episode already Marked does not move it');
reset role;

-- ============ Unmark ============
select pg_temp.age((select id from bureau));
set local role authenticated;
select public.unmark_episodes((select id from bureau), '[{"season_number": 1, "episode_number": 2}]');
select is(pg_temp.last_activity((select id from bureau)), now(), 'an Unmark moves it');
reset role;

-- ============ Status ============
set local role authenticated;
select public.track_media((select id from comete), 'plan_to_watch');
select is(pg_temp.last_activity((select id from comete)), now(), 'a new entry starts at that moment');
reset role;

select pg_temp.age((select id from comete));
set local role authenticated;
select public.set_status((select id from comete), 'completed');
select is(pg_temp.last_activity((select id from comete)), now(), 'a Status change moves it');
reset role;

-- ============ Edits that are not Activity ============
select pg_temp.age((select id from comete));
set local role authenticated;
select public.update_entry(pg_temp.entry_on((select id from comete)), '{"rating": 4}');
select is(pg_temp.last_activity((select id from comete)), '2020-01-01 00:00:00+00'::timestamptz,
  'a Rating does not move it');
select public.update_entry(pg_temp.entry_on((select id from comete)), '{"notes": "Superbe"}');
select is(pg_temp.last_activity((select id from comete)), '2020-01-01 00:00:00+00'::timestamptz,
  'notes do not move it');
select public.update_entry(pg_temp.entry_on((select id from comete)), '{"snoozed": true}');
select is(pg_temp.last_activity((select id from comete)), '2020-01-01 00:00:00+00'::timestamptz,
  'pausing does not move it');
select public.update_entry(pg_temp.entry_on((select id from comete)), '{"snoozed": false}');
select is(pg_temp.last_activity((select id from comete)), '2020-01-01 00:00:00+00'::timestamptz,
  'unpausing does not move it');
reset role;

-- No entry function changes the dates alone; whatever writes them, they don't move it.
update public.watch_entries set started_at = '2025-02-01', finished_at = '2025-02-02'
 where id = pg_temp.entry_on((select id from comete));
select is(pg_temp.last_activity((select id from comete)), '2020-01-01 00:00:00+00'::timestamptz,
  'a date change does not move it');

-- ============ Remove ============
set local role authenticated;
select lives_ok($$ select public.remove_entry((select id from veilleurs)) $$,
  'removing an entry takes its Marks with it, without a conflict');
select is(pg_temp.entry_on((select id from veilleurs)), null, 'the entry is gone');
reset role;

-- ============ Existing entries are filled by the migration ============
-- Puts the table back as it was before 0038, with an entry last updated long ago, then
-- replays 0038's own statements as recorded by the CLI when it applied them.
alter table public.watch_entries drop column last_activity_at;
alter table public.watch_entries disable trigger watch_entries_set_updated_at;
update public.watch_entries set updated_at = '2024-06-01 12:00:00+00'
 where id = pg_temp.entry_on((select id from bureau));
alter table public.watch_entries enable trigger watch_entries_set_updated_at;

do $$
declare s text;
begin
  for s in
    select unnest(statements) from supabase_migrations.schema_migrations
     where name = 'watch_entries_last_activity_at'
  loop
    execute s;
  end loop;
end;
$$;

select is(pg_temp.last_activity((select id from bureau)), '2024-06-01 12:00:00+00'::timestamptz,
  'an existing entry starts at its updated_at');
select is((select updated_at from public.watch_entries
            where id = pg_temp.entry_on((select id from bureau))),
  '2024-06-01 12:00:00+00'::timestamptz,
  'the backfill leaves updated_at as it was, so the owner''s list keeps its order');
select col_not_null('public', 'watch_entries', 'last_activity_at', 'every entry has one');
select col_default_is('public', 'watch_entries', 'last_activity_at', 'now()',
  'a new entry starts at now()');

select * from finish();
rollback;
