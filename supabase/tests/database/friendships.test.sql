begin;
select plan(9);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@test.local'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@test.local'),
  ('00000000-0000-0000-0000-00000000000d', 'dave@test.local');

insert into public.friendships (id, user_id, friend_id, status) values
  ('33333333-3333-3333-3333-333333333333',
   '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b', 'pending');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
update public.friendships set status = 'accepted' where id = '33333333-3333-3333-3333-333333333333';
reset role;
select is((select status::text from public.friendships where id = '33333333-3333-3333-3333-333333333333'),
  'pending', 'the sender cannot Accept their own Friend Request');

set local role authenticated;
select throws_ok(
  $$ insert into public.friendships (user_id, friend_id, status)
     values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000d', 'accepted') $$,
  '42501', null, 'a User cannot send a Friend Request already accepted');
select lives_ok(
  $$ insert into public.friendships (user_id, friend_id, status)
     values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000d', 'pending') $$,
  'a User can send a pending Friend Request');
select throws_ok(
  $$ insert into public.friendships (user_id, friend_id, status)
     values ('00000000-0000-0000-0000-00000000000d', '00000000-0000-0000-0000-00000000000b', 'pending') $$,
  '42501', null, 'a User cannot send a Friend Request on someone else''s behalf');
reset role;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
set local role authenticated;
select throws_ok(
  $$ update public.friendships set user_id = '00000000-0000-0000-0000-00000000000d'
      where id = '33333333-3333-3333-3333-333333333333' $$,
  '42501', null, 'the recipient cannot change who sent the request');
select throws_ok(
  $$ update public.friendships set friend_id = '00000000-0000-0000-0000-00000000000d'
      where id = '33333333-3333-3333-3333-333333333333' $$,
  '42501', null, 'the recipient cannot change who the request is for');
update public.friendships set status = 'accepted' where id = '33333333-3333-3333-3333-333333333333';
reset role;
select is((select status::text from public.friendships where id = '33333333-3333-3333-3333-333333333333'),
  'accepted', 'the recipient can Accept a Friend Request');
select is((select user_id::text from public.friendships where id = '33333333-3333-3333-3333-333333333333'),
  '00000000-0000-0000-0000-00000000000a', 'the request still comes from alice');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
set local role authenticated;
update public.friendships set status = 'pending' where id = '33333333-3333-3333-3333-333333333333';
reset role;
select is((select status::text from public.friendships where id = '33333333-3333-3333-3333-333333333333'),
  'accepted', 'the recipient cannot move an accepted Friendship back to pending');

select * from finish();
rollback;
