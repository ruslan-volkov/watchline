-- Who a Notification reaches, and who may forget a device.
-- Run with `supabase test db` (needs `supabase start`).
begin;
select plan(16);

-- ============ Fixtures (as the table owner, RLS bypassed) ============
-- alice: every switch on, two devices. dave: every switch on, no device.
-- bob, carol, erin, fred: one device each, and one switch off each.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@test.local'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@test.local'),
  ('00000000-0000-0000-0000-00000000000c', 'carol@test.local'),
  ('00000000-0000-0000-0000-00000000000d', 'dave@test.local'),
  ('00000000-0000-0000-0000-00000000000e', 'erin@test.local'),
  ('00000000-0000-0000-0000-00000000000f', 'fred@test.local');

select is(
  (select downloads_enabled from public.profiles where id = '00000000-0000-0000-0000-00000000000a'),
  true, 'the Download switch is on by default');

update public.profiles set digest_enabled = false          where id = '00000000-0000-0000-0000-00000000000b';
update public.profiles set friend_requests_enabled = false where id = '00000000-0000-0000-0000-00000000000c';
update public.profiles set recommendations_enabled = false where id = '00000000-0000-0000-0000-00000000000e';
update public.profiles set downloads_enabled = false       where id = '00000000-0000-0000-0000-00000000000f';

insert into public.push_tokens (user_id, token) values
  ('00000000-0000-0000-0000-00000000000a', 'alice-phone'),
  ('00000000-0000-0000-0000-00000000000a', 'alice-tablet'),
  ('00000000-0000-0000-0000-00000000000b', 'bob-phone'),
  ('00000000-0000-0000-0000-00000000000c', 'carol-phone'),
  ('00000000-0000-0000-0000-00000000000e', 'erin-phone'),
  ('00000000-0000-0000-0000-00000000000f', 'fred-phone');

create temporary table everyone (ids uuid[]) on commit drop;
insert into everyone values (array[
  '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b',
  '00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000d',
  '00000000-0000-0000-0000-00000000000e', '00000000-0000-0000-0000-00000000000f']::uuid[]);
grant select on everyone to service_role;

-- ============ The Edge Functions' role reads recipients ============
set local role service_role;

select is(
  array(select token from public.push_recipients((select ids from everyone), 'digest') order by token),
  array['alice-phone', 'alice-tablet', 'carol-phone', 'erin-phone', 'fred-phone'],
  'the Daily Digest reaches only users whose Digest switch is on');
-- The Accepted Notification is sent with this same kind, so the database can't tell the
-- two apart; that it does is checked in notify-friend-accepted/message.test.ts.
select is(
  array(select token from public.push_recipients((select ids from everyone), 'friend_request') order by token),
  array['alice-phone', 'alice-tablet', 'bob-phone', 'erin-phone', 'fred-phone'],
  'a Friend Request reaches only users whose Friend Request switch is on');
select is(
  array(select token from public.push_recipients((select ids from everyone), 'recommendation') order by token),
  array['alice-phone', 'alice-tablet', 'bob-phone', 'carol-phone', 'fred-phone'],
  'a Recommendation reaches only users whose Recommendation switch is on');
select is(
  array(select token from public.push_recipients((select ids from everyone), 'download') order by token),
  array['alice-phone', 'alice-tablet', 'bob-phone', 'carol-phone', 'erin-phone'],
  'a Download Notification reaches only users whose Download switch is on');

select results_eq(
  $$ select user_id, token from public.push_recipients(
       array['00000000-0000-0000-0000-00000000000a']::uuid[], 'download') order by token $$,
  $$ values ('00000000-0000-0000-0000-00000000000a'::uuid, 'alice-phone'),
            ('00000000-0000-0000-0000-00000000000a'::uuid, 'alice-tablet') $$,
  'a user with several devices gets every one of them');
select is(
  (select count(*)::int from public.push_recipients(
     array['00000000-0000-0000-0000-00000000000d']::uuid[], 'download')),
  0, 'a user with no device gets nothing');
select is(
  array(select token from public.push_recipients(
     array['00000000-0000-0000-0000-00000000000b']::uuid[], 'download')),
  array['bob-phone'], 'only the given users are returned');
select throws_ok(
  $$ select * from public.push_recipients(array['00000000-0000-0000-0000-00000000000a']::uuid[], 'nudge') $$,
  '22P02', null, 'an unknown kind is an error');

-- ============ The Edge Functions' role forgets devices Expo says are gone ============
select is(public.forget_push_tokens(array['alice-tablet', 'no-such-token']), 1,
  'forgetting reports how many devices were removed');
select is(
  array(select token from public.push_tokens
         where user_id = '00000000-0000-0000-0000-00000000000a'),
  array['alice-phone'], 'only the given tokens are forgotten');
reset role;

-- ============ Clients can do neither ============
set local role anon;
select throws_ok(
  $$ select * from public.push_recipients(array['00000000-0000-0000-0000-00000000000a']::uuid[], 'download') $$,
  '42501', null, 'anon cannot read recipients');
select throws_ok($$ select public.forget_push_tokens(array['alice-phone']) $$,
  '42501', null, 'anon cannot forget devices');
reset role;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
select throws_ok(
  $$ select * from public.push_recipients(array['00000000-0000-0000-0000-00000000000b']::uuid[], 'download') $$,
  '42501', null, 'a signed-in user cannot read recipients');
select throws_ok($$ select public.forget_push_tokens(array['bob-phone']) $$,
  '42501', null, 'a signed-in user cannot forget devices');
reset role;

select is((select count(*)::int from public.push_tokens), 5,
  'the refused calls forgot nothing');

select * from finish();
rollback;
