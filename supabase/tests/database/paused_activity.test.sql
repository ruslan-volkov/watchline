-- Paused entries are never part of Activity (GLOSSARY.md): a Friend cannot read them or
-- their Marks through any select, and unpausing brings them back as they are now.
-- Run with `supabase test db` (needs `supabase start`).
begin;
select plan(11);

-- ============ Fixtures ============
-- alice <-> bob: accepted friends. dave: stranger. bob watches two Series and Pauses one.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@test.local'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@test.local'),
  ('00000000-0000-0000-0000-00000000000d', 'dave@test.local');

insert into public.friendships (user_id, friend_id, status) values
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b', 'accepted');

select set_config('app.now', '2026-12-01 12:00:00+00', true);

-- Two Ended Series, two Aired Episodes each.
set local role service_role;
create temporary table paused_show on commit drop as
  select * from public.apply_media_snapshot($json${
    "tmdb_id": 300001, "media_type": "tv", "title": "Paused Show",
    "poster_path": null, "backdrop_path": null, "release_date": "2025-01-10", "run": "ended",
    "seasons": [
      {"season_number": 1, "name": "Saison 1", "episodes": [
        {"episode_number": 1, "title": "Un", "air_date": "2025-01-10"},
        {"episode_number": 2, "title": "Deux", "air_date": "2025-01-17"}]}
    ]}$json$::jsonb);
create temporary table active_show on commit drop as
  select * from public.apply_media_snapshot($json${
    "tmdb_id": 300002, "media_type": "tv", "title": "Active Show",
    "poster_path": null, "backdrop_path": null, "release_date": "2025-01-10", "run": "ended",
    "seasons": [
      {"season_number": 1, "name": "Saison 1", "episodes": [
        {"episode_number": 1, "title": "Un", "air_date": "2025-01-10"},
        {"episode_number": 2, "title": "Deux", "air_date": "2025-01-17"}]}
    ]}$json$::jsonb);
reset role;
grant select on paused_show, active_show to authenticated;

-- bob Marks S1E1 of each, then Pauses the first.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
set local role authenticated;
select public.mark_episodes((select id from paused_show), '[{"season_number": 1, "episode_number": 1}]');
select public.mark_episodes((select id from active_show), '[{"season_number": 1, "episode_number": 1}]');
reset role;

-- The ids bob's calls gave his entries, for the checks below.
create temporary table bob_entries on commit drop as
  select e.id, e.media_id from public.watch_entries e
   where e.user_id = '00000000-0000-0000-0000-00000000000b';
grant select on bob_entries to authenticated;
create function pg_temp.paused_entry() returns uuid language sql as $$
  select b.id from bob_entries b join paused_show m on m.id = b.media_id;
$$;
create function pg_temp.active_entry() returns uuid language sql as $$
  select b.id from bob_entries b join active_show m on m.id = b.media_id;
$$;

set local role authenticated;
select public.update_entry(pg_temp.paused_entry(), '{"snoozed": true}');
reset role;

-- ============ alice, bob's Friend, while the entry is Paused ============
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;

select is((select array_agg(id) from public.watch_entries),
  array[pg_temp.active_entry()],
  'a Friend reads only the entries that are not Paused');
select is((select count(*)::int from public.watch_entries where id = pg_temp.paused_entry()),
  0, 'a Friend cannot read a Paused entry by its id');
select is((select count(*)::int from public.watch_entries where snoozed),
  0, 'a Friend cannot find Paused entries by asking for them');
select is((select array_agg(distinct entry_id) from public.episode_progress),
  array[pg_temp.active_entry()],
  'a Friend reads only the Marks on entries that are not Paused');
select is((select count(*)::int from public.episode_progress where entry_id = pg_temp.paused_entry()),
  0, 'a Friend cannot read the Marks on a Paused entry by its id');
reset role;

-- ============ bob, the owner, Marks while Paused ============
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.watch_entries where snoozed),
  1, 'the owner still reads his Paused entry');
select public.mark_episodes((select id from paused_show), '[{"season_number": 1, "episode_number": 2}]');
select is((select count(*)::int from public.episode_progress where entry_id = pg_temp.paused_entry()),
  2, 'the owner still reads the Marks on his Paused entry, including new ones');

-- ============ bob unpauses ============
select public.update_entry(pg_temp.paused_entry(), '{"snoozed": false}');
reset role;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.watch_entries where id = pg_temp.paused_entry()),
  1, 'once unpaused, the entry is back for a Friend');
select is((select array_agg(episode_number order by episode_number) from public.episode_progress
            where entry_id = pg_temp.paused_entry()),
  array[1, 2], 'with its current Marks, including those made while it was Paused');
reset role;

-- ============ dave, a stranger ============
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000d","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.watch_entries) + (select count(*)::int from public.episode_progress),
  0, 'a non-Friend reads no entry and no Mark');
reset role;

-- ============ bob hides his Activity ============
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
set local role authenticated;
update public.profiles set activity_visible = false where id = '00000000-0000-0000-0000-00000000000b';
reset role;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.watch_entries) + (select count(*)::int from public.episode_progress),
  0, 'with Hidden Activity, a Friend reads no entry and no Mark');
reset role;

select * from finish();
rollback;
