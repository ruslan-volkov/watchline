begin;
select plan(29);

select ok(not has_function_privilege('anon', 'private.database_daily_properties()', 'execute'),
  'anon cannot read the daily database event');
select ok(not has_function_privilege('authenticated', 'private.database_daily_properties()', 'execute'),
  'authenticated (a User or a Guest) cannot read the daily database event');
select ok(not has_function_privilege('anon', 'private.send_database_daily()', 'execute'),
  'anon cannot send the daily database event');
select ok(not has_function_privilege('authenticated', 'private.send_database_daily()', 'execute'),
  'authenticated cannot send the daily database event');
select ok(not has_function_privilege('anon', 'private.record_guest_conversion()', 'execute'),
  'anon cannot run the conversion trigger''s function');
select ok(not has_function_privilege('authenticated', 'private.record_guest_conversion()', 'execute'),
  'authenticated cannot run the conversion trigger''s function');
select ok(not has_table_privilege('authenticated', 'private.guest_conversions', 'select'),
  'authenticated cannot read the conversion times');
select ok(not has_table_privilege('anon', 'private.guest_conversions', 'insert'),
  'anon cannot write a conversion time');
select ok(not exists (
    select 1 from information_schema.routines
     where routine_schema = 'public'
       and routine_name in ('database_daily_properties', 'send_database_daily')),
  'neither function is in public, so PostgREST serves neither');

select is(
  (select schedule from cron.job where jobname = 'watchline-database-daily'), '59 23 * * *',
  'the daily database event is sent at 23:59 UTC, at the end of the day it counts');
select is(
  (select command from cron.job where jobname = 'watchline-database-daily'),
  'select private.send_database_daily()',
  'the job sends the event through the function');

insert into auth.users (id, email, is_anonymous, created_at) values
  ('00000000-0000-0000-0000-0000000000c1', null, true, '2026-11-20 08:00:00+00'),
  ('00000000-0000-0000-0000-0000000000c2', 'direct@test.local', false, '2026-11-20 08:00:00+00');

update auth.users set email = 'c1@test.local', is_anonymous = false
  where id = '00000000-0000-0000-0000-0000000000c1';
select results_eq(
  $$ select converted_at from private.guest_conversions
      where user_id = '00000000-0000-0000-0000-0000000000c1' $$,
  $$ values (now()) $$,
  'a Guest who becomes a User records the time of the conversion');

update auth.users set email = 'c1-new@test.local'
  where id = '00000000-0000-0000-0000-0000000000c1';
select is(
  (select count(*)::int from private.guest_conversions
    where user_id = '00000000-0000-0000-0000-0000000000c1'), 1,
  'a later change to that User records nothing more');

update auth.users set email = 'direct-new@test.local'
  where id = '00000000-0000-0000-0000-0000000000c2';
select is(
  (select count(*)::int from private.guest_conversions
    where user_id = '00000000-0000-0000-0000-0000000000c2'), 0,
  'a User who signed up directly records no conversion');

delete from auth.users where id = '00000000-0000-0000-0000-0000000000c1';
select is(
  (select count(*)::int from private.guest_conversions
    where user_id = '00000000-0000-0000-0000-0000000000c1'), 0,
  'deleting the account deletes its conversion time');

select set_config('app.now', '2026-12-03 12:00:00+00', true);

create temporary table seeded on commit drop as
  select private.database_daily_properties() as p;

insert into auth.users (id, email, is_anonymous, created_at) values
  ('00000000-0000-0000-0000-0000000000a1', 'old@test.local', false, '2026-12-02 23:59:00+00'),
  ('00000000-0000-0000-0000-0000000000a2', null, true, '2026-12-02 10:00:00+00'),
  ('00000000-0000-0000-0000-0000000000a3', 'was-guest-yesterday@test.local', false, '2026-11-30 10:00:00+00'),
  ('00000000-0000-0000-0000-0000000000b1', 'new1@test.local', false, '2026-12-03 00:00:00+00'),
  ('00000000-0000-0000-0000-0000000000b2', 'new2@test.local', false, '2026-12-03 11:00:00+00'),
  ('00000000-0000-0000-0000-0000000000b3', null, true, '2026-12-03 01:00:00+00'),
  ('00000000-0000-0000-0000-0000000000b4', null, true, '2026-12-03 02:00:00+00'),
  ('00000000-0000-0000-0000-0000000000b5', null, true, '2026-12-03 03:00:00+00'),
  ('00000000-0000-0000-0000-0000000000b6', 'converted@test.local', false, '2026-11-25 09:00:00+00');
insert into private.guest_conversions (user_id, converted_at) values
  ('00000000-0000-0000-0000-0000000000a3', '2026-12-02 22:00:00+00'),
  ('00000000-0000-0000-0000-0000000000b6', '2026-12-03 09:30:00+00');
insert into auth.users (id, email, is_anonymous, created_at) values
  ('00000000-0000-0000-0000-0000000000b7', null, true, '2026-12-03 04:00:00+00');
update auth.users set email = 'quick@test.local', is_anonymous = false
  where id = '00000000-0000-0000-0000-0000000000b7';
update private.guest_conversions set converted_at = '2026-12-03 05:00:00+00'
  where user_id = '00000000-0000-0000-0000-0000000000b7';

insert into storage.objects (bucket_id, name, metadata) values
  ('avatars', 'daily-test/a.jpg', '{"size": 1200}'),
  ('avatars', 'daily-test/b.jpg', '{"size": 3400}');

select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated","is_anonymous":false}', true);
select public.send_feedback('problem', 'Waiting one', false, 'web', '1.0.0', 'Firefox', '133',
  'en', 'production');
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000b3","role":"authenticated","is_anonymous":true}', true);
select public.send_feedback('idea', 'Waiting two', false, 'web', '1.0.0', 'Firefox', '133',
  'fr', 'production');
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated","is_anonymous":false}', true);
select public.send_feedback('idea', 'Already handled', false, 'mobile', '1.0.0', 'iOS', '18.2',
  'en', 'production');
select set_config('request.jwt.claims', '', true);
select private.handle_feedback(f.id) from private.feedback f
  where f.sender = '00000000-0000-0000-0000-0000000000b1';

create temporary table after on commit drop as
  select private.database_daily_properties() as p;

select is(
  (select (a.p->>'total_users')::int - (b.p->>'total_users')::int from after a, seeded b), 6,
  'total Users counts every User, whenever they signed up or converted');
select is(
  (select (a.p->>'total_guests')::int - (b.p->>'total_guests')::int from after a, seeded b), 4,
  'total Guests counts every Guest');
select is(
  (select (a.p->>'new_users')::int - (b.p->>'new_users')::int from after a, seeded b), 2,
  'new Users counts the Users created today (UTC) who were never a Guest, not yesterday''s');
select is(
  (select (a.p->>'new_guests')::int - (b.p->>'new_guests')::int from after a, seeded b), 4,
  'new Guests counts the Guests created today (UTC), one who signed up since included, not yesterday''s');
select is(
  (select (p->>'converted_guests')::int from after), 2,
  'Guests who became Users counts today''s conversions only');
select is(
  (select (a.p->>'unhandled_feedback')::int - (b.p->>'unhandled_feedback')::int
     from after a, seeded b), 2,
  'unhandled Feedback counts the Feedback with no handled date and leaves out handled ones');
select is(
  (select (a.p->>'storage_bytes')::bigint - (b.p->>'storage_bytes')::bigint from after a, seeded b),
  4600::bigint,
  'storage size adds up the size of every stored object');
select cmp_ok(
  abs((private.database_daily_properties()->>'database_bytes')::bigint
      - pg_database_size(current_database())),
  '<',
  1048576::bigint,
  'database size is the size of the database, to within 1 MB as the files on disk grow between two reads');

select results_eq(
  $$ select k from after, jsonb_object_keys(p) k order by k $$,
  $$ values ('app_env'), ('converted_guests'), ('database_bytes'), ('new_guests'), ('new_users'),
            ('storage_bytes'), ('total_guests'), ('total_users'), ('unhandled_feedback') $$,
  'the event keeps every earlier property and adds only unhandled_feedback');

select is((select p->>'app_env' from after), null,
  'with no app_env secret in Vault, as in seed.sql, the event carries none');

create temporary table queued_before on commit drop as
  select count(*)::int as n from net.http_request_queue;
select is(private.send_database_daily(), false, 'with no PostHog key in Vault, nothing is sent');
select is((select count(*)::int from net.http_request_queue), (select n from queued_before),
  'and no request is queued');

select vault.create_secret('staging', 'app_env');
select vault.create_secret('phc_test_key', 'posthog_project_key');
select is((private.database_daily_properties())->>'app_env', 'staging',
  'app_env comes from the Vault secret');

select private.send_database_daily();
select results_eq(
  $$ select url, convert_from(body, 'UTF8')::jsonb #>> '{event}',
            convert_from(body, 'UTF8')::jsonb #>> '{api_key}',
            convert_from(body, 'UTF8')::jsonb #>> '{properties,app_env}'
       from net.http_request_queue
      where url like '%posthog%' $$,
  $$ values ('https://eu.i.posthog.com/i/v0/e/'::text, 'database_daily'::text,
             'phc_test_key'::text, 'staging'::text) $$,
  'with both secrets, one database_daily event is queued for PostHog, tagged with app_env');

select * from finish();
rollback;
