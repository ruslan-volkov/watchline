-- Sending a Friend Request (see Accept in GLOSSARY.md): sending one to someone who has
-- already sent you one Accepts theirs, and only the recipient's own send does that.
-- Run with `supabase test db` (needs `supabase start`).
begin;
select plan(14);

-- ============ Fixtures (as the table owner, RLS bypassed) ============
-- alice -> bob: request pending. alice -> carol: request pending. dave: no link yet.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@test.local'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@test.local'),
  ('00000000-0000-0000-0000-00000000000c', 'carol@test.local'),
  ('00000000-0000-0000-0000-00000000000d', 'dave@test.local');

insert into public.friendships (id, user_id, friend_id, status) values
  ('44444444-4444-4444-4444-4444444444ab',
   '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b', 'pending'),
  ('44444444-4444-4444-4444-4444444444ac',
   '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000c', 'pending');

-- ============ bob sends to alice, who already sent him one ============
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
set local role authenticated;
select results_eq(
  $$ select outcome::text, friendship_id
       from public.send_friend_request('00000000-0000-0000-0000-00000000000a') $$,
  $$ values ('accepted', '44444444-4444-4444-4444-4444444444ab'::uuid) $$,
  'sending to someone who already sent you a Friend Request Accepts theirs');
reset role;

select is((select status::text from public.friendships where id = '44444444-4444-4444-4444-4444444444ab'),
  'accepted', 'their Friend Request is now accepted');
select is((select user_id::text from public.friendships where id = '44444444-4444-4444-4444-4444444444ab'),
  '00000000-0000-0000-0000-00000000000a', 'the Friendship still comes from alice, who sent first');
select is(
  (select count(*)::int from public.friendships
    where '00000000-0000-0000-0000-00000000000a' in (user_id, friend_id)
      and '00000000-0000-0000-0000-00000000000b' in (user_id, friend_id)),
  1, 'alice and bob share one row, not a second request');

-- ============ alice sends to carol again: only the recipient can Accept ============
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
select throws_ok(
  $$ select * from public.send_friend_request('00000000-0000-0000-0000-00000000000c') $$,
  '23505', null, 'sending the same Friend Request twice fails');
reset role;
select is((select status::text from public.friendships where id = '44444444-4444-4444-4444-4444444444ac'),
  'pending', 'the sender sending again does not Accept their own Friend Request');

-- ============ alice and bob are Friends: neither can send again ============
set local role authenticated;
select throws_ok(
  $$ select * from public.send_friend_request('00000000-0000-0000-0000-00000000000b') $$,
  '23505', null, 'a Friend cannot be sent a Friend Request');
reset role;

-- ============ dave sends to carol, no request between them ============
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000d","role":"authenticated"}', true);
set local role authenticated;
select is(
  (select outcome::text from public.send_friend_request('00000000-0000-0000-0000-00000000000c')),
  'sent', 'sending to someone with no request between you sends a Friend Request');
select results_eq(
  $$ select user_id, status::text from public.friendships
      where friend_id = '00000000-0000-0000-0000-00000000000c'
        and user_id = '00000000-0000-0000-0000-00000000000d' $$,
  $$ values ('00000000-0000-0000-0000-00000000000d'::uuid, 'pending') $$,
  'the sent Friend Request is pending, from dave');
select throws_ok(
  $$ select * from public.send_friend_request('00000000-0000-0000-0000-00000000000d') $$,
  '23514', null, 'a User cannot send a Friend Request to themselves');
reset role;

-- ============ the table itself: one row per pair, whichever way ============
-- A direct insert (the Data API still allows one) cannot open a second request in the
-- other direction.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
set local role authenticated;
select throws_ok(
  $$ insert into public.friendships (user_id, friend_id, status)
     values ('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000a', 'pending') $$,
  '23505', null, 'a reverse Friend Request cannot be inserted next to a pending one');
select throws_ok(
  $$ insert into public.friendships (user_id, friend_id, status)
     values ('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000d', 'pending') $$,
  '23505', null, 'a reverse Friend Request cannot be inserted next to a pending one, either sender');
reset role;

-- ============ grants ============
select ok(not has_function_privilege('anon', 'public.send_friend_request(uuid)', 'execute'),
  'anon cannot send a Friend Request');
select ok(has_function_privilege('authenticated', 'public.send_friend_request(uuid)', 'execute'),
  'a signed-in User can send a Friend Request');

select * from finish();
rollback;
