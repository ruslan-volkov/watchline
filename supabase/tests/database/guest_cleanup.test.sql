-- Guest cleanup (ADR 0007): a Guest with no activity for 30 days or more is deleted with
-- their data, silently. Last activity is the latest of the sign-in, the account's
-- creation, the last session refresh (a visit, reading included) and the last write to a
-- Watch Entry (0043). A User, including a Guest who
-- signed up, is never deleted. Catalogue rows stay, since every user shares them.
-- Run with `supabase test db` (needs `supabase start`).
begin;
select plan(29);

select set_config('app.now', '2026-12-01 12:00:00+00', true);

-- Each fixture's last activity, against app.now:
--   gone30   Guest, signed in exactly 30 days ago, a Watch Entry with a Rating note and
--            Marks written before that: deleted.
--   kept29   Guest, signed in 29 days ago: kept.
--   justin   Guest, signed in 30 days ago less one second: kept.
--   writer   Guest, signed in a year ago, wrote to a Watch Entry 10 days ago: kept.
--   stale    Guest, signed in a year ago, last wrote to a Watch Entry exactly 30 days ago:
--            deleted.
--   silent   Guest, never signed in, created 40 days ago, nothing written: deleted.
--   newbie   Guest, never signed in, created 10 days ago: kept.
--   reader   Guest, signed in a year ago, never wrote, refreshed a session 5 days ago:
--            kept.
--   lapsed   Guest, signed in a year ago, never wrote, last refreshed a session exactly
--            30 days ago: deleted.
--   alice    User, last seen two years ago: kept.
--   signedup Guest who signed up (no longer anonymous), last seen a year ago: kept.
insert into auth.users (id, email, is_anonymous, created_at, last_sign_in_at) values
  ('00000000-0000-0000-0000-0000000000c1', null, true,
     '2026-09-01 12:00:00+00', '2026-11-01 12:00:00+00'),
  ('00000000-0000-0000-0000-0000000000c2', null, true,
     '2026-09-01 12:00:00+00', '2026-11-02 12:00:00+00'),
  ('00000000-0000-0000-0000-0000000000c3', null, true,
     '2026-09-01 12:00:00+00', '2026-11-01 12:00:01+00'),
  ('00000000-0000-0000-0000-0000000000c4', null, true,
     '2025-12-01 12:00:00+00', '2025-12-01 12:00:00+00'),
  ('00000000-0000-0000-0000-0000000000c5', null, true,
     '2026-10-22 12:00:00+00', null),
  ('00000000-0000-0000-0000-0000000000c6', null, true,
     '2026-11-21 12:00:00+00', null),
  ('00000000-0000-0000-0000-00000000000a', 'alice@test.local', false,
     '2024-12-01 12:00:00+00', '2024-12-01 12:00:00+00'),
  ('00000000-0000-0000-0000-0000000000c7', 'gaspard@test.local', false,
     '2025-12-01 12:00:00+00', '2025-12-01 12:00:00+00'),
  ('00000000-0000-0000-0000-0000000000c8', null, true,
     '2025-12-01 12:00:00+00', '2025-12-01 12:00:00+00'),
  ('00000000-0000-0000-0000-0000000000c9', null, true,
     '2025-12-01 12:00:00+00', '2025-12-01 12:00:00+00'),
  ('00000000-0000-0000-0000-0000000000ca', null, true,
     '2025-12-01 12:00:00+00', '2025-12-01 12:00:00+00');

-- Their sessions, as GoTrue leaves them after a refresh: updated_at and refreshed_at (a
-- timestamp without time zone, in UTC) both move. The lapsed one's updated_at is older,
-- so only refreshed_at reaches the cutoff and the UTC reading of it is what is tested.
insert into auth.sessions (id, user_id, created_at, updated_at, refreshed_at) values
  (gen_random_uuid(), '00000000-0000-0000-0000-0000000000c9',
     '2025-12-01 12:00:00+00', '2026-11-26 12:00:00+00', '2026-11-26 12:00:00'),
  (gen_random_uuid(), '00000000-0000-0000-0000-0000000000ca',
     '2025-12-01 12:00:00+00', '2026-10-01 12:00:00+00', '2026-11-01 12:00:00');

-- Bureau 14: a Series with two Episodes. The Guests' and Users' entries point at it.
set local role service_role;
create temporary table bureau on commit drop as
  select * from public.apply_media_snapshot($json${
    "tmdb_id": 200014, "media_type": "tv", "title": "Bureau 14",
    "poster_path": null, "backdrop_path": null, "release_date": "2025-01-10", "run": "ended",
    "seasons": [
      {"season_number": 1, "name": "Saison 1", "episodes": [
        {"episode_number": 1, "title": "Le premier jour", "air_date": "2025-01-10"},
        {"episode_number": 2, "title": "La dernière réunion", "air_date": "2025-01-17"}]}
    ]}$json$::jsonb);
reset role;

insert into public.watch_entries (user_id, media_id, status, rating)
  select u.id, (select id from bureau), 'watching', 4
    from (values
      ('00000000-0000-0000-0000-0000000000c1'::uuid),
      ('00000000-0000-0000-0000-0000000000c4'::uuid),
      ('00000000-0000-0000-0000-0000000000c8'::uuid),
      ('00000000-0000-0000-0000-00000000000a'::uuid),
      ('00000000-0000-0000-0000-0000000000c7'::uuid)) as u (id);
insert into public.watch_entry_notes (entry_id, notes)
  select id, 'Le bureau, mais en mieux.' from public.watch_entries
   where user_id = '00000000-0000-0000-0000-0000000000c1';
insert into public.episode_progress (entry_id, season_number, episode_number)
  select id, 1, n from public.watch_entries, generate_series(1, 2) as n
   where user_id = '00000000-0000-0000-0000-0000000000c1';

-- Each entry's last write, set after the Marks (whose triggers bump updated_at to the
-- real clock), with the updated_at trigger off so it holds.
alter table public.watch_entries disable trigger watch_entries_set_updated_at;
update public.watch_entries set updated_at = case user_id
    when '00000000-0000-0000-0000-0000000000c1' then '2026-10-15 12:00:00+00'::timestamptz
    when '00000000-0000-0000-0000-0000000000c4' then '2026-11-21 12:00:00+00'::timestamptz
    when '00000000-0000-0000-0000-0000000000c8' then '2026-11-01 12:00:00+00'::timestamptz
    else '2024-12-01 12:00:00+00'::timestamptz
  end;
alter table public.watch_entries enable trigger watch_entries_set_updated_at;

-- ============ Who may run it ============
select ok(not has_function_privilege('anon', 'private.delete_inactive_guests()', 'execute'),
  'anon cannot run the cleanup');
select ok(not has_function_privilege('authenticated', 'private.delete_inactive_guests()', 'execute'),
  'authenticated (a User or a Guest) cannot run the cleanup');
select ok(not has_function_privilege('service_role', 'private.delete_inactive_guests()', 'execute'),
  'service_role (an Edge Function) cannot run the cleanup');
select ok(not exists (
    select 1 from information_schema.routines
     where routine_schema = 'public' and routine_name = 'delete_inactive_guests'),
  'the cleanup is not in public, so PostgREST does not serve it');

-- ============ The schedule ============
select is(
  (select schedule from cron.job where jobname = 'watchline-delete-inactive-guests'),
  '30 4 * * *',
  'pg_cron runs the cleanup once a day');
select ok(
  (select command like '%private.delete_inactive_guests()%' from cron.job
    where jobname = 'watchline-delete-inactive-guests'),
  'the job calls the cleanup in SQL');

-- ============ The run ============
select is(private.delete_inactive_guests(), 4,
  'the cleanup deletes the four inactive Guests and says so');

select ok(not exists (select 1 from auth.users where id = '00000000-0000-0000-0000-0000000000c1'),
  'a Guest whose last sign-in was 30 days ago is deleted');
select ok(not exists (select 1 from public.profiles where id = '00000000-0000-0000-0000-0000000000c1'),
  'their profile goes with them');
select is((select count(*)::int from public.watch_entries
            where user_id = '00000000-0000-0000-0000-0000000000c1'), 0,
  'their Watch Entries go with them');
select is((select count(*)::int from public.watch_entry_notes), 0,
  'their Rating notes go with them (only they had one)');
select is((select count(*)::int from public.episode_progress), 0,
  'their Marks go with them (only they had any)');

select ok(not exists (select 1 from auth.users where id = '00000000-0000-0000-0000-0000000000c8'),
  'a Guest whose last write to a Watch Entry was exactly 30 days ago is deleted');
select is((select count(*)::int from public.watch_entries
            where user_id = '00000000-0000-0000-0000-0000000000c8'), 0,
  'and their Watch Entry goes with them');

select ok(not exists (select 1 from auth.users where id = '00000000-0000-0000-0000-0000000000c5'),
  'a Guest who never signed in or wrote, created 40 days ago, is deleted');

select ok(exists (select 1 from auth.users where id = '00000000-0000-0000-0000-0000000000c2'),
  'a Guest who signed in 29 days ago is kept');
select ok(exists (select 1 from auth.users where id = '00000000-0000-0000-0000-0000000000c3'),
  'a Guest who signed in one second short of 30 days ago is kept');
select ok(exists (select 1 from auth.users where id = '00000000-0000-0000-0000-0000000000c4'),
  'a Guest with an old sign-in but a write to a Watch Entry 10 days ago is kept');
select is((select count(*)::int from public.watch_entries
            where user_id = '00000000-0000-0000-0000-0000000000c4'), 1,
  'and keeps their Watch Entry');
select ok(exists (select 1 from auth.users where id = '00000000-0000-0000-0000-0000000000c6'),
  'a Guest created 10 days ago who never signed in again is kept');

select ok(exists (select 1 from auth.users where id = '00000000-0000-0000-0000-0000000000c9'),
  'a Guest who never wrote but refreshed a session 5 days ago (came back to read) is kept');
select ok(not exists (select 1 from auth.users where id = '00000000-0000-0000-0000-0000000000ca'),
  'a Guest whose last session refresh was exactly 30 days ago is deleted');
select is((select count(*)::int from auth.sessions
            where user_id = '00000000-0000-0000-0000-0000000000ca'), 0,
  'and their session goes with them, so the browser holding it is signed out');

select ok(exists (select 1 from auth.users where id = '00000000-0000-0000-0000-00000000000a'),
  'a User last active two years ago is kept');
select ok(exists (select 1 from auth.users where id = '00000000-0000-0000-0000-0000000000c7'),
  'a Guest who signed up, last active a year ago, is kept');
select is((select count(*)::int from public.watch_entries
            where user_id in ('00000000-0000-0000-0000-00000000000a',
                              '00000000-0000-0000-0000-0000000000c7')), 2,
  'the Users keep their Watch Entries');

-- ============ The Catalogue stays ============
select ok(exists (select 1 from public.media where id = (select id from bureau)),
  'the Media the deleted Guest tracked stays');
select is((select count(*)::int from public.seasons where media_id = (select id from bureau)), 1,
  'its Season stays');
select is((select count(*)::int from public.episodes where media_id = (select id from bureau)), 2,
  'its Episodes stay');

select * from finish();
rollback;
