-- Paused entries are never part of Activity (GLOSSARY.md): a Friend can't read a Paused
-- Watch Entry or its Marks through any select, and the owner still can. Unpausing brings
-- the entry back as it is now. Run with `npm run test:db` (needs `supabase start`).
begin;
select plan(22);

-- ============ Fixtures (as the table owner, RLS bypassed) ============
-- alice <-> bob and erin <-> bob: accepted friends. dave: a stranger to alice.
-- alice has a Paused entry with a Mark and a Watching one; erin hides her Activity.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@test.local'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@test.local'),
  ('00000000-0000-0000-0000-00000000000d', 'dave@test.local'),
  ('00000000-0000-0000-0000-00000000000e', 'erin@test.local');

insert into public.friendships (user_id, friend_id, status) values
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b', 'accepted'),
  ('00000000-0000-0000-0000-00000000000e', '00000000-0000-0000-0000-00000000000b', 'accepted');

update public.profiles set activity_visible = false where id = '00000000-0000-0000-0000-00000000000e';

insert into public.media (id, tmdb_id, media_type, title) values
  ('11111111-1111-1111-1111-111111111111', 1, 'tv', 'Paused Show'),
  ('11111111-1111-1111-1111-111111111112', 2, 'tv', 'Watched Show');

insert into public.watch_entries (id, user_id, media_id, status, paused) values
  ('22222222-2222-2222-2222-22222222222a', '00000000-0000-0000-0000-00000000000a', '11111111-1111-1111-1111-111111111111', 'watching', true),
  ('22222222-2222-2222-2222-22222222222b', '00000000-0000-0000-0000-00000000000a', '11111111-1111-1111-1111-111111111112', 'watching', false),
  ('22222222-2222-2222-2222-22222222222e', '00000000-0000-0000-0000-00000000000e', '11111111-1111-1111-1111-111111111112', 'watching', false);

insert into public.episode_progress (entry_id, season_number, episode_number) values
  ('22222222-2222-2222-2222-22222222222a', 1, 1),
  ('22222222-2222-2222-2222-22222222222b', 1, 1),
  ('22222222-2222-2222-2222-22222222222e', 1, 1);

-- ============ bob, alice's Friend, while the entry is Paused ============
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
set local role authenticated;

select is((select count(*)::int from public.watch_entries where id = '22222222-2222-2222-2222-22222222222a'),
  0, 'a Friend cannot read a Paused entry by its id');
select is((select count(*)::int from public.watch_entries where user_id = '00000000-0000-0000-0000-00000000000a' and paused),
  0, 'a Friend cannot find a Friend''s Paused entries by asking for them');
select is((select array_agg(m.title)::text from public.watch_entries e join public.media m on m.id = e.media_id
             where e.user_id = '00000000-0000-0000-0000-00000000000a'),
  '{"Watched Show"}', 'a Friend reads only the entries that are not Paused');
select is((select count(*)::int from public.episode_progress where entry_id = '22222222-2222-2222-2222-22222222222a'),
  0, 'a Friend cannot read the Marks on a Paused entry');
select is((select count(*)::int from public.episode_progress p
             join public.watch_entries e on e.id = p.entry_id
            where e.user_id = '00000000-0000-0000-0000-00000000000a'),
  1, 'a Friend reads only the Marks on entries that are not Paused');
select is((select count(*)::int from public.watch_entries where user_id = '00000000-0000-0000-0000-00000000000e'),
  0, 'a Friend with Hidden Activity shows no entries');
select is((select count(*)::int from public.episode_progress where entry_id = '22222222-2222-2222-2222-22222222222e'),
  0, 'a Friend with Hidden Activity shows no Marks');
reset role;

-- ============ dave, a stranger to alice ============
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000d","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.watch_entries),
  0, 'a non-Friend reads no entries, Paused or not');
select is((select count(*)::int from public.episode_progress),
  0, 'a non-Friend reads no Marks, Paused or not');
reset role;

-- ============ alice, the owner, Marks while Paused and still reads it all ============
-- The Mark made while Paused, written as the table owner like the fixtures.
insert into public.episode_progress (entry_id, season_number, episode_number) values
  ('22222222-2222-2222-2222-22222222222a', 1, 2);

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
select is((select paused::text from public.watch_entries where id = '22222222-2222-2222-2222-22222222222a'),
  'true', 'the owner reads her Paused entry');
select is((select count(*)::int from public.watch_entries),
  2, 'the owner reads all her entries, Paused or not');
select is((select count(*)::int from public.episode_progress where entry_id = '22222222-2222-2222-2222-22222222222a'),
  2, 'the owner reads the Marks on her Paused entry, including one made while Paused');
reset role;

-- ============ bob, still while Paused, then once alice unpauses ============
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.episode_progress where entry_id = '22222222-2222-2222-2222-22222222222a'),
  0, 'a Friend cannot read a Mark made while the entry is Paused');
reset role;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
select public.update_entry('22222222-2222-2222-2222-22222222222a', '{"paused": false}');
reset role;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
set local role authenticated;
select is((select row(status, paused)::text from public.watch_entries where id = '22222222-2222-2222-2222-22222222222a'),
  '(watching,f)', 'once unpaused, the entry is back for a Friend as it is now');
select is((select array_agg(episode_number order by episode_number)::text from public.episode_progress
            where entry_id = '22222222-2222-2222-2222-22222222222a'),
  '{1,2}', 'once unpaused, a Friend reads its current Marks, including one made while Paused');
select is((select count(*)::int from public.watch_entries where user_id = '00000000-0000-0000-0000-00000000000a'),
  2, 'once unpaused, a Friend reads all the owner''s entries');
reset role;

-- ============ alice pauses again ============
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
select public.update_entry('22222222-2222-2222-2222-22222222222a', '{"paused": true}');
select throws_ok($$ select public.update_entry('22222222-2222-2222-2222-22222222222a', '{"snoozed": false}') $$,
  'P0001', 'snoozed_is_now_paused',
  'update_entry refuses the old snoozed key loudly, so a build sending it doesn''t fail silently');
select is((select paused from public.watch_entries where id = '22222222-2222-2222-2222-22222222222a'),
  true, 'the refused snoozed key leaves the entry Paused');
select is((select count(*)::int from public.episode_progress where entry_id = '22222222-2222-2222-2222-22222222222a'),
  2, 'the owner still reads the Marks after pausing again');
reset role;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.watch_entries where id = '22222222-2222-2222-2222-22222222222a'),
  0, 'pausing again hides the entry from a Friend');
select is((select count(*)::int from public.episode_progress where entry_id = '22222222-2222-2222-2222-22222222222a'),
  0, 'pausing again hides its Marks from a Friend');
select is((select count(*)::int from public.watch_entries where paused),
  0, 'a Friend never reads an entry flagged Paused, so the flag reveals nothing');
reset role;

select * from finish();
rollback;
