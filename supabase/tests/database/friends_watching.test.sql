-- friends_watching (0050): the « Regarde … » line's read. At most one Watching entry per
-- accepted Friend, the latest by last_activity_at, and only what the read rules on
-- watch_entries already let the caller see. Run with `npm run test:db`.
begin;
select plan(11);

-- ============ Fixtures (as the table owner, RLS bypassed) ============
-- bob is the caller. alice and erin are his accepted Friends; erin hides her Activity.
-- carol has a Friend Request pending with bob; dave is a stranger. gus is a Guest with an
-- accepted friendship to alice, so his refusal comes from the Guest rule alone.
insert into auth.users (id, email, is_anonymous) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@test.local', false),
  ('00000000-0000-0000-0000-00000000000b', 'bob@test.local', false),
  ('00000000-0000-0000-0000-00000000000c', 'carol@test.local', false),
  ('00000000-0000-0000-0000-00000000000d', 'dave@test.local', false),
  ('00000000-0000-0000-0000-00000000000e', 'erin@test.local', false),
  ('00000000-0000-0000-0000-0000000000a9', null, true);

insert into public.friendships (user_id, friend_id, status) values
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b', 'accepted'),
  ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000e', 'accepted'),
  ('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000b', 'pending'),
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000a9', 'accepted');

update public.profiles set activity_visible = false where id = '00000000-0000-0000-0000-00000000000e';

insert into public.media (id, tmdb_id, media_type, title) values
  ('11111111-1111-1111-1111-111111111111', 1, 'tv', 'Older Show'),
  ('11111111-1111-1111-1111-111111111112', 2, 'tv', 'Latest Show'),
  ('11111111-1111-1111-1111-111111111113', 3, 'tv', 'Paused Show'),
  ('11111111-1111-1111-1111-111111111114', 4, 'movie', 'Finished Film'),
  ('11111111-1111-1111-1111-111111111115', 5, 'tv', 'Tied Show');

-- alice: two Watching entries, a newer Paused one and a newer Completed one. Only
-- 'Latest Show' may come back. Everyone else Watches 'Older Show', bob included.
insert into public.watch_entries (id, user_id, media_id, status, paused, last_activity_at) values
  ('22222222-2222-2222-2222-2222222222a1', '00000000-0000-0000-0000-00000000000a', '11111111-1111-1111-1111-111111111111', 'watching', false, '2026-01-01'),
  ('22222222-2222-2222-2222-2222222222a2', '00000000-0000-0000-0000-00000000000a', '11111111-1111-1111-1111-111111111112', 'watching', false, '2026-02-01'),
  ('22222222-2222-2222-2222-2222222222a3', '00000000-0000-0000-0000-00000000000a', '11111111-1111-1111-1111-111111111113', 'watching', true,  '2026-03-01'),
  ('22222222-2222-2222-2222-2222222222a4', '00000000-0000-0000-0000-00000000000a', '11111111-1111-1111-1111-111111111114', 'completed', false, '2026-04-01'),
  ('22222222-2222-2222-2222-2222222222b1', '00000000-0000-0000-0000-00000000000b', '11111111-1111-1111-1111-111111111111', 'watching', false, '2026-05-01'),
  ('22222222-2222-2222-2222-2222222222c1', '00000000-0000-0000-0000-00000000000c', '11111111-1111-1111-1111-111111111111', 'watching', false, '2026-01-01'),
  ('22222222-2222-2222-2222-2222222222d1', '00000000-0000-0000-0000-00000000000d', '11111111-1111-1111-1111-111111111111', 'watching', false, '2026-01-01'),
  ('22222222-2222-2222-2222-2222222222e1', '00000000-0000-0000-0000-00000000000e', '11111111-1111-1111-1111-111111111111', 'watching', false, '2026-01-01');

-- ============ bob reads his Friends' latest Watching titles ============
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated","is_anonymous":false}', true);
set local role authenticated;

select is((select count(*)::int from public.friends_watching()
            where user_id = '00000000-0000-0000-0000-00000000000a'),
  1, 'one row for a Friend with several Watching entries');
select is((select title from public.friends_watching()
            where user_id = '00000000-0000-0000-0000-00000000000a'),
  'Latest Show', 'the Friend''s latest Watching entry wins, not a newer Paused or Completed one');
select results_eq(
  $$ select id, user_id, status::text, rating, last_activity_at, tmdb_id, media_type::text, title, poster_path
       from public.friends_watching() $$,
  $$ values ('22222222-2222-2222-2222-2222222222a2'::uuid, '00000000-0000-0000-0000-00000000000a'::uuid,
             'watching', null::numeric, '2026-02-01'::timestamptz, 2, 'tv', 'Latest Show', null::text) $$,
  'bob reads only alice: not himself, his pending request, a stranger or a Friend who hides her Activity');
select is((select count(*)::int from public.friends_watching()
            where user_id = '00000000-0000-0000-0000-00000000000c'),
  0, 'no row for a pending Friend Request');
select is((select count(*)::int from public.friends_watching()
            where user_id = '00000000-0000-0000-0000-00000000000d'),
  0, 'no row for a non-Friend');
select is((select count(*)::int from public.friends_watching()
            where user_id = '00000000-0000-0000-0000-00000000000e'),
  0, 'no row for a Friend who doesn''t share her Activity');
reset role;

-- ============ Pausing the latest entry brings back the one before ============
update public.watch_entries set paused = true where id = '22222222-2222-2222-2222-2222222222a2';
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated","is_anonymous":false}', true);
set local role authenticated;
select is((select title from public.friends_watching()
            where user_id = '00000000-0000-0000-0000-00000000000a'),
  'Older Show', 'a Paused entry is never the latest, however recent');
reset role;

-- ============ A tie on last_activity_at goes to the greatest entry id ============
update public.watch_entries set paused = false where id = '22222222-2222-2222-2222-2222222222a2';
insert into public.watch_entries (id, user_id, media_id, status, last_activity_at) values
  ('22222222-2222-2222-2222-2222222222a5', '00000000-0000-0000-0000-00000000000a', '11111111-1111-1111-1111-111111111115', 'watching', '2026-02-01');
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated","is_anonymous":false}', true);
set local role authenticated;
select is((select title from public.friends_watching()
            where user_id = '00000000-0000-0000-0000-00000000000a'),
  'Tied Show', 'a tie on last_activity_at goes to the greatest entry id');
reset role;

-- ============ A Guest reads no one's, even with an accepted Friend ============
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000a9","role":"authenticated","is_anonymous":true}', true);
set local role authenticated;
select is((select count(*)::int from public.friends_watching()),
  0, 'a Guest reads no Friend''s Watching title');
reset role;

-- ============ Who may call it ============
select ok(not has_function_privilege('anon', 'public.friends_watching()', 'EXECUTE'),
  'anon cannot call friends_watching');
select ok(has_function_privilege('authenticated', 'public.friends_watching()', 'EXECUTE'),
  'a signed-in user can call friends_watching');

select * from finish();
rollback;
