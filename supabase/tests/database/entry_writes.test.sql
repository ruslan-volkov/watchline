-- Only the transition functions write a Watch Entry and its Marks (user story 43). A
-- signed-in user can read entries (their own and a visible Friend's) but cannot insert,
-- update or delete watch_entries or episode_progress through the Data API, and the
-- functions act on the caller's own rows only.
-- Run with `supabase test db` (needs `supabase start`).
begin;
select plan(35);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@test.local'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@test.local');
update public.profiles set timezone = 'Europe/Paris'
  where id in ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b');
insert into public.friendships (user_id, friend_id, status) values
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b', 'accepted');
select set_config('app.now', '2026-12-01 12:00:00+00', true);

-- Bureau 14: Ended, two Episodes, all Aired. Comète: a Movie.
set local role service_role;
create temporary table bureau on commit drop as
  select * from public.apply_media_snapshot($json${
    "tmdb_id": 200002, "media_type": "tv", "title": "Bureau 14",
    "poster_path": null, "backdrop_path": null, "release_date": "2025-01-10", "run": "ended",
    "seasons": [
      {"season_number": 1, "name": "Saison 1", "episodes": [
        {"episode_number": 1, "title": "Le premier jour", "air_date": "2025-01-10"},
        {"episode_number": 2, "title": "La dernière réunion", "air_date": "2025-01-17"}]}
    ]}$json$::jsonb);
create temporary table comete on commit drop as
  select * from public.apply_media_snapshot($json${
    "tmdb_id": 100002, "media_type": "movie", "title": "Comète",
    "poster_path": null, "backdrop_path": null, "release_date": "2026-01-01", "run": null
    }$json$::jsonb);
reset role;
grant select on bureau, comete to authenticated;

-- Bob's entry on Bureau 14 (Watching, S1E1 Marked, rated 4), set up as the owner.
insert into public.watch_entries (id, user_id, media_id, status, started_at, rating) values
  ('22222222-2222-2222-2222-22222222222b', '00000000-0000-0000-0000-00000000000b',
   (select id from bureau), 'watching', '2026-11-01', 4);
insert into public.episode_progress (entry_id, season_number, episode_number, watched_at) values
  ('22222222-2222-2222-2222-22222222222b', 1, 1, '2026-11-01');

-- Bob's entry, Marks and notes, as one comparable text.
create function pg_temp.bob_state() returns text language sql security definer as $$
  select format('%s rating=%s marks=%s notes=%s', e.status, e.rating,
    (select count(*) from public.episode_progress p where p.entry_id = e.id),
    (select n.notes from public.watch_entry_notes n where n.entry_id = e.id))
    from public.watch_entries e where e.id = '22222222-2222-2222-2222-22222222222b';
$$;

-- The error code a statement raises, or null when it succeeds.
create function pg_temp.sqlstate_of(sql text) returns text language plpgsql as $$
begin
  execute sql;
  return null;
exception when others then
  return sqlstate;
end;
$$;

-- ============ Grants ============
select is(
  (select coalesce(string_agg(table_name || ':' || privilege_type, ' '
                              order by table_name, privilege_type), '')
     from information_schema.role_table_grants
    where grantee = 'authenticated' and table_schema = 'public'
      and table_name in ('watch_entries', 'episode_progress')),
  'episode_progress:SELECT watch_entries:SELECT',
  'signed-in users hold only SELECT on watch_entries and episode_progress');

select is(
  (select string_agg(p.proname || ':' || p.prosecdef || ':' || array_to_string(p.proconfig, ','),
                     ' ' order by p.proname)
     from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.proname in ('mark_episodes', 'unmark_episodes', 'set_status', 'track_media',
                        'update_entry', 'remove_entry')),
  'mark_episodes:true:search_path=public remove_entry:true:search_path=public '
  'set_status:true:search_path=public track_media:true:search_path=public '
  'unmark_episodes:true:search_path=public update_entry:true:search_path=public',
  'every function that writes entries runs as its owner with a fixed search_path');

-- ============ alice: no direct writes ============
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;

select is(pg_temp.sqlstate_of($$
  insert into public.watch_entries (user_id, media_id, status)
  values ('00000000-0000-0000-0000-00000000000a', (select id from comete), 'completed') $$),
  '42501', 'alice cannot insert her own entry directly');

select is(pg_temp.sqlstate_of($$ select public.mark_episodes((select id from bureau),
  '[{"season_number":1,"episode_number":1}]') $$),
  null, 'alice Marks S1E1 through mark_episodes');
select is(pg_temp.sqlstate_of($$
  insert into public.episode_progress (entry_id, season_number, episode_number)
  select id, 1, 2 from public.watch_entries
   where user_id = '00000000-0000-0000-0000-00000000000a' $$),
  '42501', 'alice cannot insert a Mark on her own entry directly');
select is(pg_temp.sqlstate_of($$
  update public.watch_entries set status = 'completed', finished_at = '2026-12-01'
   where user_id = '00000000-0000-0000-0000-00000000000a' $$),
  '42501', 'alice cannot update her own entry''s Status directly');
select is(pg_temp.sqlstate_of($$
  update public.watch_entries set rating = 5
   where user_id = '00000000-0000-0000-0000-00000000000a' $$),
  '42501', 'alice cannot update her own entry''s Rating directly');
select is(pg_temp.sqlstate_of($$
  delete from public.episode_progress p using public.watch_entries e
   where p.entry_id = e.id and e.user_id = '00000000-0000-0000-0000-00000000000a' $$),
  '42501', 'alice cannot delete her own Marks directly');
select is(pg_temp.sqlstate_of($$
  delete from public.watch_entries where user_id = '00000000-0000-0000-0000-00000000000a' $$),
  '42501', 'alice cannot delete her own entry directly');
select is(pg_temp.sqlstate_of($$ truncate public.episode_progress, public.watch_entries $$),
  '42501', 'alice cannot truncate the tables');

select is(
  (select e.status::text || ' marks=' || count(p.*)
     from public.watch_entries e left join public.episode_progress p on p.entry_id = e.id
    where e.user_id = '00000000-0000-0000-0000-00000000000a' group by e.status),
  'watching marks=1', 'alice''s entry is as mark_episodes left it');

-- ============ alice: still reads a Friend's entry ============
select is(
  (select e.status::text || ' marks=' || count(p.*)
     from public.watch_entries e left join public.episode_progress p on p.entry_id = e.id
    where e.user_id = '00000000-0000-0000-0000-00000000000b' group by e.status),
  'watching marks=1', 'alice still reads her Friend bob''s entry and Marks');

-- ============ alice: the functions act on her own rows only ============
select is(pg_temp.sqlstate_of($$
  select public.update_entry('22222222-2222-2222-2222-22222222222b',
    '{"rating": 1, "snoozed": true, "notes": "alice was here"}') $$),
  'P0002', 'alice cannot rate bob''s entry through update_entry');
select is(pg_temp.sqlstate_of($$ select public.mark_episodes((select id from bureau),
  '[{"season_number":1,"episode_number":2}]') $$),
  null, 'alice Marks S1E2 of the Series bob also tracks');
select is(pg_temp.sqlstate_of($$ select public.unmark_episodes((select id from bureau),
  '[{"season_number":1,"episode_number":1}]') $$),
  null, 'alice Unmarks S1E1 of the Series bob also tracks');
select is(pg_temp.sqlstate_of($$ select public.set_status((select id from bureau), 'dropped') $$),
  null, 'alice drops the Series bob also tracks');
select is(pg_temp.sqlstate_of($$ select public.track_media((select id from bureau), 'plan_to_watch') $$),
  null, 'alice adds the Series bob also tracks');
select is(pg_temp.sqlstate_of($$ select public.remove_entry((select id from bureau)) $$),
  null, 'alice removes the Series bob also tracks');
select is(
  (select count(*)::int from public.watch_entries
    where user_id = '00000000-0000-0000-0000-00000000000a'),
  0, 'remove_entry removed alice''s entry');
select is(pg_temp.sqlstate_of($$ select public.unmark_episodes((select id from bureau),
  '[{"season_number":1,"episode_number":1}]') $$),
  'P0001', 'once alice no longer tracks it, Unmark finds no entry of hers (bob''s is not hers)');
select is(pg_temp.sqlstate_of($$ select public.remove_entry((select id from bureau)) $$),
  null, 'removing a Media alice does not track does nothing and succeeds');
select is(pg_temp.bob_state(), 'watching rating=4.0 marks=1 notes=',
  'bob''s entry, Rating, Marks and notes are untouched by everything alice did');

select is(pg_temp.sqlstate_of($$ select public.track_media((select id from comete), 'completed') $$),
  null, 'alice adds Comète as Completed');
select is(pg_temp.sqlstate_of($$
  select public.update_entry((select id from public.watch_entries
     where user_id = '00000000-0000-0000-0000-00000000000a'), '{"rating": 4.5, "notes": "beau"}') $$),
  null, 'alice rates her own entry through update_entry');
select is(
  (select e.status::text || ' rating=' || e.rating || ' notes=' || n.notes
     from public.watch_entries e join public.watch_entry_notes n on n.entry_id = e.id
    where e.user_id = '00000000-0000-0000-0000-00000000000a'),
  'completed rating=4.5 notes=beau', 'her Rating and notes are saved');
select is(pg_temp.sqlstate_of($$ select public.remove_entry((select id from comete)) $$),
  null, 'alice removes Comète');
reset role;
select is(
  (select count(*)::int from public.watch_entry_notes n
     join public.watch_entries e on e.id = n.entry_id
    where e.user_id = '00000000-0000-0000-0000-00000000000a'),
  0, 'the notes go with the removed entry');

-- ============ A token with no user ============
select set_config('request.jwt.claims', '{"role":"authenticated"}', true);
set local role authenticated;
select is(pg_temp.sqlstate_of($$ select public.mark_episodes((select id from bureau),
  '[{"season_number":1,"episode_number":1}]') $$), '42501', 'mark_episodes needs a signed-in user');
select is(pg_temp.sqlstate_of($$ select public.unmark_episodes((select id from bureau),
  '[{"season_number":1,"episode_number":1}]') $$), '42501', 'unmark_episodes needs a signed-in user');
select is(pg_temp.sqlstate_of($$ select public.set_status((select id from comete), 'watching') $$),
  '42501', 'set_status needs a signed-in user');
select is(pg_temp.sqlstate_of($$ select public.track_media((select id from comete), 'watching') $$),
  '42501', 'track_media needs a signed-in user');
select is(pg_temp.sqlstate_of($$ select public.update_entry('22222222-2222-2222-2222-22222222222b',
  '{"rating": 1}') $$), '42501', 'update_entry needs a signed-in user');
select is(pg_temp.sqlstate_of($$ select public.remove_entry((select id from bureau)) $$),
  '42501', 'remove_entry needs a signed-in user');
reset role;

-- ============ anonymous ============
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select is(pg_temp.sqlstate_of($$ select public.remove_entry('00000000-0000-0000-0000-000000000000') $$),
  '42501', 'anonymous callers cannot run remove_entry');
reset role;

select is(pg_temp.bob_state(), 'watching rating=4.0 marks=1 notes=',
  'bob''s entry is still untouched at the end');

select * from finish();
rollback;
