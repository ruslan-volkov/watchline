-- Paused entries are never part of Activity (GLOSSARY.md): a Friend cannot read them or
-- their Marks through any select, and unpausing brings them back as they are now.
-- Run with `supabase test db` (needs `supabase start`).
begin;
select plan(11);

-- ============ Fixtures (as the table owner, RLS bypassed) ============
-- alice <-> bob: accepted friends. dave: stranger. bob has one Paused and one active entry.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@test.local'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@test.local'),
  ('00000000-0000-0000-0000-00000000000d', 'dave@test.local');

insert into public.friendships (user_id, friend_id, status) values
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b', 'accepted');

insert into public.media (id, tmdb_id, media_type, title) values
  ('11111111-1111-1111-1111-111111111111', 1, 'tv', 'Paused Show'),
  ('11111111-1111-1111-1111-111111111112', 2, 'tv', 'Active Show');

insert into public.watch_entries (id, user_id, media_id, status, snoozed) values
  ('22222222-2222-2222-2222-2222222222b1', '00000000-0000-0000-0000-00000000000b',
   '11111111-1111-1111-1111-111111111111', 'watching', true),
  ('22222222-2222-2222-2222-2222222222b2', '00000000-0000-0000-0000-00000000000b',
   '11111111-1111-1111-1111-111111111112', 'watching', false);

insert into public.episode_progress (entry_id, season_number, episode_number) values
  ('22222222-2222-2222-2222-2222222222b1', 1, 1),
  ('22222222-2222-2222-2222-2222222222b2', 1, 1);

-- ============ alice, bob's Friend, while the entry is Paused ============
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;

select is((select array_agg(media_id::text order by media_id) from public.watch_entries),
  array['11111111-1111-1111-1111-111111111112'],
  'a Friend reads only the entries that are not Paused');
select is((select count(*)::int from public.watch_entries where id = '22222222-2222-2222-2222-2222222222b1'),
  0, 'a Friend cannot read a Paused entry by its id');
select is((select count(*)::int from public.watch_entries where snoozed),
  0, 'a Friend cannot find Paused entries by asking for them');
select is((select array_agg(entry_id::text) from public.episode_progress),
  array['22222222-2222-2222-2222-2222222222b2'],
  'a Friend reads only the Marks on entries that are not Paused');
select is((select count(*)::int from public.episode_progress where entry_id = '22222222-2222-2222-2222-2222222222b1'),
  0, 'a Friend cannot read the Marks on a Paused entry by its id');
reset role;

-- ============ bob, the owner, Marks while Paused ============
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.watch_entries where snoozed),
  1, 'the owner still reads his Paused entry');
reset role;
insert into public.episode_progress (entry_id, season_number, episode_number) values
  ('22222222-2222-2222-2222-2222222222b1', 1, 2);
set local role authenticated;
select is((select count(*)::int from public.episode_progress where entry_id = '22222222-2222-2222-2222-2222222222b1'),
  2, 'the owner still reads the Marks on his Paused entry, including new ones');
reset role;

-- ============ bob unpauses ============
update public.watch_entries set snoozed = false where id = '22222222-2222-2222-2222-2222222222b1';

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.watch_entries where id = '22222222-2222-2222-2222-2222222222b1'),
  1, 'once unpaused, the entry is back for a Friend');
select is((select array_agg(episode_number order by episode_number) from public.episode_progress
            where entry_id = '22222222-2222-2222-2222-2222222222b1'),
  array[1, 2], 'with its current Marks, including those made while it was Paused');
reset role;

-- ============ dave, a stranger ============
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000d","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.watch_entries) + (select count(*)::int from public.episode_progress),
  0, 'a non-Friend reads no entry and no Mark');
reset role;

-- ============ bob hides his Activity ============
update public.profiles set activity_visible = false where id = '00000000-0000-0000-0000-00000000000b';

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.watch_entries) + (select count(*)::int from public.episode_progress),
  0, 'with Hidden Activity, a Friend reads no entry and no Mark');
reset role;

select * from finish();
rollback;
