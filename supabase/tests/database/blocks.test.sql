begin;
select plan(35);

insert into auth.users (id, email, is_anonymous) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@test.local', false),
  ('00000000-0000-0000-0000-00000000000b', 'bob@test.local', false),
  ('00000000-0000-0000-0000-00000000000c', 'carol@test.local', false),
  ('00000000-0000-0000-0000-00000000000d', 'dave@test.local', false),
  ('00000000-0000-0000-0000-00000000000e', 'erin@test.local', false),
  ('00000000-0000-0000-0000-0000000000a9', null, true);
update public.profiles set username = 'alice' where id = '00000000-0000-0000-0000-00000000000a';
update public.profiles set username = 'bob' where id = '00000000-0000-0000-0000-00000000000b';
update public.profiles set username = 'carol' where id = '00000000-0000-0000-0000-00000000000c';
update public.profiles set username = 'dave' where id = '00000000-0000-0000-0000-00000000000d';
update public.profiles set username = 'erin' where id = '00000000-0000-0000-0000-00000000000e';

insert into public.friendships (user_id, friend_id, status) values
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b', 'accepted'),
  ('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000a', 'pending'),
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000e', 'pending');

insert into public.media (id, tmdb_id, media_type, title) values
  ('11111111-1111-1111-1111-111111111111', 1, 'tv', 'Test Show');
insert into public.watch_entries (user_id, media_id, status) values
  ('00000000-0000-0000-0000-00000000000a', '11111111-1111-1111-1111-111111111111', 'watching'),
  ('00000000-0000-0000-0000-00000000000b', '11111111-1111-1111-1111-111111111111', 'watching');
insert into public.recommendations (sender_id, recipient_id, media_id) values
  ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000a',
   '11111111-1111-1111-1111-111111111111'),
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b',
   '11111111-1111-1111-1111-111111111111');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
insert into public.blocks (blocker_id, blocked_id) values
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b');
insert into public.blocks (blocker_id, blocked_id) values
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000c');
select lives_ok(
  $$ insert into public.blocks (blocker_id, blocked_id) values
       ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000d') $$,
  'a User can Block someone found in User Search');
insert into public.blocks (blocker_id, blocked_id) values
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000e');
reset role;

select is(
  (select count(*)::int from public.friendships
    where '00000000-0000-0000-0000-00000000000a' in (user_id, friend_id)
      and '00000000-0000-0000-0000-00000000000b' in (user_id, friend_id)),
  0, 'Blocking a Friend ends the Friendship');
select is(
  (select count(*)::int from public.friendships
    where '00000000-0000-0000-0000-00000000000a' in (user_id, friend_id)
      and '00000000-0000-0000-0000-00000000000c' in (user_id, friend_id)),
  0, 'Blocking someone who sent a Friend Request deletes it');
select is(
  (select count(*)::int from public.friendships
    where '00000000-0000-0000-0000-00000000000a' in (user_id, friend_id)
      and '00000000-0000-0000-0000-00000000000e' in (user_id, friend_id)),
  0, 'Blocking someone the blocker sent a Friend Request deletes it');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.search_profiles('bob')), 0,
  'the blocker does not find the blocked User in User Search');
select throws_ok(
  $$ select * from public.send_friend_request('00000000-0000-0000-0000-00000000000b') $$,
  '42501', null, 'the blocker cannot send the blocked User a Friend Request');
select throws_ok(
  $$ insert into public.friendships (user_id, friend_id, status)
     values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b', 'pending') $$,
  '42501', null, 'the blocker cannot insert a Friend Request through the Data API');
select is(
  (select count(*)::int from public.watch_entries where user_id = '00000000-0000-0000-0000-00000000000b'),
  0, 'the blocker does not see the blocked User''s Activity');
select is((select count(*)::int from public.recommendations), 0,
  'the blocker sees no past Recommendation with the blocked User');
select results_eq(
  $$ select blocked_id::text from public.blocks order by blocked_id $$,
  $$ values ('00000000-0000-0000-0000-00000000000b'), ('00000000-0000-0000-0000-00000000000c'),
            ('00000000-0000-0000-0000-00000000000d'), ('00000000-0000-0000-0000-00000000000e') $$,
  'the blocker reads their own blocks');
select results_eq(
  $$ select id::text, username from public.blocked_profiles() order by username $$,
  $$ values ('00000000-0000-0000-0000-00000000000b', 'bob'),
            ('00000000-0000-0000-0000-00000000000c', 'carol'),
            ('00000000-0000-0000-0000-00000000000d', 'dave'),
            ('00000000-0000-0000-0000-00000000000e', 'erin') $$,
  'the blocker lists the Username of each User they blocked');
select is(
  (select count(*)::int from public.profiles where id = '00000000-0000-0000-0000-00000000000d'),
  0, 'Blocking someone found in User Search does not open their whole Profile row');
reset role;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.search_profiles('alice')), 0,
  'the blocked User does not find the blocker in User Search');
select throws_ok(
  $$ select * from public.send_friend_request('00000000-0000-0000-0000-00000000000a') $$,
  '42501', null, 'the blocked User cannot send the blocker a Friend Request');
select throws_ok(
  $$ insert into public.friendships (user_id, friend_id, status)
     values ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000a', 'pending') $$,
  '42501', null, 'the blocked User cannot insert a Friend Request through the Data API');
select is(
  (select count(*)::int from public.watch_entries where user_id = '00000000-0000-0000-0000-00000000000a'),
  0, 'the blocked User does not see the blocker''s Activity');
select is((select count(*)::int from public.recommendations), 0,
  'the blocked User sees no past Recommendation with the blocker');
select is((select count(*)::int from public.blocks), 0,
  'the blocked User cannot read that they are blocked');
select is((select count(*)::int from public.blocked_profiles()), 0,
  'the blocked User does not find the blocker in their own Blocked people');
select is(
  (select count(*)::int from public.profiles where id = '00000000-0000-0000-0000-00000000000a'),
  0, 'the blocked User no longer reads the blocker''s Profile');
select throws_ok(
  $$ insert into public.blocks (blocker_id, blocked_id) values
       ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000d') $$,
  '42501', null, 'a User cannot Block on someone else''s behalf');
delete from public.blocks;
reset role;
select is(
  (select count(*)::int from public.blocks
    where blocker_id = '00000000-0000-0000-0000-00000000000a'
      and blocked_id = '00000000-0000-0000-0000-00000000000b'),
  1, 'the blocked User cannot lift the block');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000d","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.search_profiles('alice')), 0,
  'someone found in User Search and Blocked no longer finds the blocker');
reset role;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
set local role authenticated;
select lives_ok(
  $$ insert into public.blocks (blocker_id, blocked_id) values
       ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000a') $$,
  'the blocked User can Block the blocker too');
reset role;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
delete from public.blocks where blocked_id = '00000000-0000-0000-0000-00000000000b';
select is((select count(*)::int from public.search_profiles('bob')), 0,
  'one Unblock does not lift the other''s block');
select throws_ok(
  $$ select * from public.send_friend_request('00000000-0000-0000-0000-00000000000b') $$,
  '42501', null, 'a Friend Request still fails while the other''s block stands');
reset role;
select is(
  (select count(*)::int from public.blocks where blocker_id = '00000000-0000-0000-0000-00000000000b'),
  1, 'Unblocking leaves the other''s block in place');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
set local role authenticated;
delete from public.blocks;
select is((select count(*)::int from public.search_profiles('alice')), 1,
  'once both Unblock, each finds the other again');
select is(
  (select count(*)::int from public.friendships), 0,
  'Unblock does not bring the Friendship back');
select lives_ok(
  $$ select * from public.send_friend_request('00000000-0000-0000-0000-00000000000a') $$,
  'after Unblock, either can send a new Friend Request');
reset role;

select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000a9","role":"authenticated","is_anonymous":true}', true);
set local role authenticated;
select throws_ok(
  $$ insert into public.blocks (blocker_id, blocked_id) values
       ('00000000-0000-0000-0000-0000000000a9', '00000000-0000-0000-0000-00000000000d') $$,
  '42501', null, 'a Guest cannot Block');
reset role;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
select throws_ok(
  $$ insert into public.blocks (blocker_id, blocked_id) values
       ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000a9') $$,
  '42501', null, 'a Guest cannot be Blocked');
select throws_ok(
  $$ insert into public.blocks (blocker_id, blocked_id) values
       ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a') $$,
  '23514', null, 'a User cannot Block themselves');
reset role;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
set local role authenticated;
insert into public.blocks (blocker_id, blocked_id) values
  ('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000a');
reset role;

delete from auth.users where id = '00000000-0000-0000-0000-00000000000d';
select is(
  (select count(*)::int from public.blocks where blocked_id = '00000000-0000-0000-0000-00000000000d'),
  0, 'deleting the blocked User''s account deletes the block on them');
delete from auth.users where id = '00000000-0000-0000-0000-00000000000a';
select is(
  (select count(*)::int from public.blocks
    where '00000000-0000-0000-0000-00000000000a' in (blocker_id, blocked_id)),
  0, 'deleting an account deletes its blocks, and the blocks on it');

select * from finish();
rollback;
