-- A Username (GLOSSARY.md) is unique regardless of case, and stored without spaces at
-- either end (0053). Run with `supabase test db` (needs `supabase start`).
begin;
select plan(8);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@test.local'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@test.local'),
  ('00000000-0000-0000-0000-00000000000c', 'carol@test.local');

update public.profiles set username = 'marin' where id = '00000000-0000-0000-0000-00000000000a';

-- ============ Taking a Username ============
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated","is_anonymous":false}', true);
set local role authenticated;

select throws_ok(
  $$ update public.profiles set username = 'marin'
      where id = '00000000-0000-0000-0000-00000000000b' $$,
  '23505', null, 'a User cannot take a Username another User holds');
select throws_ok(
  $$ update public.profiles set username = 'Marin'
      where id = '00000000-0000-0000-0000-00000000000b' $$,
  '23505', null, 'a User cannot take a Username another User holds in another case');
select throws_ok(
  $$ update public.profiles set username = ' bob'
      where id = '00000000-0000-0000-0000-00000000000b' $$,
  '23514', null, 'a Username with a space at the start is refused');
select throws_ok(
  $$ update public.profiles set username = 'bob '
      where id = '00000000-0000-0000-0000-00000000000b' $$,
  '23514', null, 'a Username with a space at the end is refused');
select lives_ok(
  $$ update public.profiles set username = 'marine'
      where id = '00000000-0000-0000-0000-00000000000b' $$,
  'a User takes a Username nobody holds');
reset role;

select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated","is_anonymous":false}', true);
set local role authenticated;
select lives_ok(
  $$ update public.profiles set username = 'Marin'
      where id = '00000000-0000-0000-0000-00000000000a' $$,
  'a User changes the case of their own Username');
reset role;

-- ============ Usernames written before the rule ============
-- Replay the migration over a Username saved with spaces around it: it is trimmed, and
-- the other columns hold what they held.
update public.profiles set avatar_url = 'https://example.test/c.png'
  where id = '00000000-0000-0000-0000-00000000000c';
drop index public.profiles_username_lower_key;
alter table public.profiles drop constraint profiles_username_trimmed;
update public.profiles set username = '  carol ' where id = '00000000-0000-0000-0000-00000000000c';

do $$
declare s text;
begin
  for s in
    select unnest(statements) from supabase_migrations.schema_migrations
     where name = 'unique_usernames'
  loop
    execute s;
  end loop;
end;
$$;

select results_eq(
  $$ select username, avatar_url from public.profiles
      where id = '00000000-0000-0000-0000-00000000000c' $$,
  $$ values ('carol', 'https://example.test/c.png') $$,
  'a Username saved with spaces around it is trimmed, and nothing else changes');
select results_eq(
  $$ select username from public.profiles
      where id = '00000000-0000-0000-0000-00000000000a' $$,
  $$ values ('Marin') $$,
  'a Username saved without spaces is left as it was');

select * from finish();
rollback;
