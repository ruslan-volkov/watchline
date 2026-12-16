begin;
select plan(7);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@test.local');

select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated","is_anonymous":false}', true);
set local role authenticated;

select throws_ok(
  $$ update public.profiles set username = 'a'
      where id = '00000000-0000-0000-0000-00000000000a' $$,
  '23514', null, 'a Username of one character is refused');
select lives_ok(
  $$ update public.profiles set username = 'al'
      where id = '00000000-0000-0000-0000-00000000000a' $$,
  'a Username of two characters is stored');
select lives_ok(
  $$ update public.profiles set username = repeat('a', 24)
      where id = '00000000-0000-0000-0000-00000000000a' $$,
  'a Username of 24 characters is stored');
select throws_ok(
  $$ update public.profiles set username = repeat('a', 25)
      where id = '00000000-0000-0000-0000-00000000000a' $$,
  '23514', null, 'a Username of 25 characters is refused');
select throws_ok(
  $$ update public.profiles set username = '🎬'
      where id = '00000000-0000-0000-0000-00000000000a' $$,
  '23514', null, 'a Username of one emoji is refused');
select lives_ok(
  $$ update public.profiles set username = '🎬🍿'
      where id = '00000000-0000-0000-0000-00000000000a' $$,
  'a Username of two emoji is stored');
select lives_ok(
  $$ update public.profiles set username = null
      where id = '00000000-0000-0000-0000-00000000000a' $$,
  'a profile may still have no Username');
reset role;

select * from finish();
rollback;
