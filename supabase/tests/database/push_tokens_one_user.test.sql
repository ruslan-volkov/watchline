begin;
select plan(12);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@test.local'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@test.local');

select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated","is_anonymous":false}', true);
set local role authenticated;
select lives_ok(
  $$ select public.register_push_token('ExponentPushToken[shared]', 'ios') $$,
  'a User registers their device');
select lives_ok(
  $$ select public.register_push_token('ExponentPushToken[shared]', 'ios') $$,
  'a User registers the same device again without error');
reset role;

select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated","is_anonymous":false}', true);
set local role authenticated;
select lives_ok(
  $$ select public.register_push_token('ExponentPushToken[shared]', 'ios') $$,
  'a second User registers a device another User held');
reset role;

select results_eq(
  $$ select user_id from public.push_tokens where token = 'ExponentPushToken[shared]' $$,
  $$ values ('00000000-0000-0000-0000-00000000000b'::uuid) $$,
  'the device now belongs to the User who registered it last, and only to them');

select throws_ok(
  $$ insert into public.push_tokens (user_id, token)
     values ('00000000-0000-0000-0000-00000000000a', 'ExponentPushToken[shared]') $$,
  '23505', null, 'a second account cannot hold the same token');

insert into public.push_tokens (user_id, token)
  values ('00000000-0000-0000-0000-00000000000a', 'ExponentPushToken[alice]');

select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated","is_anonymous":false}', true);
set local role authenticated;
select is_empty(
  $$ delete from public.push_tokens where token = 'ExponentPushToken[alice]' returning id $$,
  'a User cannot delete another User''s token');
reset role;

set local role anon;
select throws_ok(
  $$ select public.register_push_token('ExponentPushToken[anon]', 'ios') $$,
  '42501', null, 'anon cannot register a device');
reset role;
select ok(not has_function_privilege('anon', 'public.register_push_token(text, text)', 'execute'),
  'anon holds no execute grant on register_push_token');

select set_config('request.jwt.claims', '{"role":"authenticated"}', true);
set local role authenticated;
select throws_ok(
  $$ select public.register_push_token('ExponentPushToken[nobody]', 'ios') $$,
  '42501', null, 'a caller with no user cannot register a device');
reset role;

alter table public.push_tokens drop constraint push_tokens_token_key;
delete from public.push_tokens;
insert into public.push_tokens (user_id, token, platform, created_at) values
  ('00000000-0000-0000-0000-00000000000a', 'ExponentPushToken[phone]', 'ios', '2026-11-01'),
  ('00000000-0000-0000-0000-00000000000b', 'ExponentPushToken[phone]', 'ios', '2026-12-01'),
  ('00000000-0000-0000-0000-00000000000a', 'ExponentPushToken[tablet]', 'android', '2026-12-10'),
  ('00000000-0000-0000-0000-00000000000b', 'ExponentPushToken[tablet]', 'android', '2026-10-01');
drop function public.register_push_token(text, text);

do $$
declare s text;
begin
  for s in
    select unnest(statements) from supabase_migrations.schema_migrations
     where name = 'push_tokens_one_user'
  loop
    execute s;
  end loop;
end;
$$;

select results_eq(
  $$ select token, user_id, platform, created_at from public.push_tokens order by token $$,
  $$ values
       ('ExponentPushToken[phone]', '00000000-0000-0000-0000-00000000000b'::uuid, 'ios',
        '2026-12-01'::timestamptz),
       ('ExponentPushToken[tablet]', '00000000-0000-0000-0000-00000000000a'::uuid, 'android',
        '2026-12-10'::timestamptz) $$,
  'the backfill keeps, for each token, the row created last, unchanged');

select has_index('public', 'push_tokens', 'push_tokens_user_id_token_key',
  'unique (user_id, token) stays, for app builds that upsert on it');
select ok(has_table_privilege('authenticated', 'public.push_tokens', 'insert'),
  'the direct insert grant stays, for app builds that upsert');

select * from finish();
rollback;
