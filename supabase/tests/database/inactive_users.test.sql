begin;
select plan(28);

insert into auth.users (id, email, is_anonymous, created_at, last_sign_in_at) values
  ('00000000-0000-0000-0000-0000000000d1', 'ines@test.local', false,
     '2026-01-01 12:00:00+00', '2026-07-01 05:15:00+00'),
  ('00000000-0000-0000-0000-0000000000d2', 'jules@test.local', false,
     '2026-01-01 12:00:00+00', '2026-07-01 05:15:01+00'),
  ('00000000-0000-0000-0000-0000000000d3', null, true,
     '2025-01-01 12:00:00+00', '2025-01-01 12:00:00+00'),
  ('00000000-0000-0000-0000-0000000000d4', 'karim@test.local', false,
     '2025-01-01 12:00:00+00', '2025-01-01 12:00:00+00'),
  ('00000000-0000-0000-0000-0000000000d5', 'lea@test.local', false,
     '2025-01-01 12:00:00+00', '2025-01-01 12:00:00+00'),
  ('00000000-0000-0000-0000-0000000000d6', 'marc@test.local', false,
     '2025-01-01 12:00:00+00', '2026-04-01 12:00:00+00'),
  ('00000000-0000-0000-0000-0000000000d7', 'nora@test.local', false,
     '2025-01-01 12:00:00+00', '2026-04-01 12:00:00+00'),
  ('00000000-0000-0000-0000-0000000000d8', 'oscar@test.local', false,
     '2025-01-01 12:00:00+00', '2026-04-01 12:00:00+00'),
  ('00000000-0000-0000-0000-0000000000d9', 'paul@test.local', false,
     '2025-01-01 12:00:00+00', '2026-01-01 12:00:00+00'),
  ('00000000-0000-0000-0000-0000000000da', 'rose@test.local', false,
     '2022-01-01 12:00:00+00', '2022-01-01 12:00:00+00'),
  ('00000000-0000-0000-0000-0000000000db', 'sami@test.local', false,
     '2025-01-01 12:00:00+00', '2026-07-15 12:00:00+00'),
  ('00000000-0000-0000-0000-0000000000dc', 'tara@test.local', false,
     '2025-01-01 12:00:00+00', '2026-07-15 12:00:00+00'),
  ('00000000-0000-0000-0000-0000000000dd', 'ugo@test.local', false,
     '2025-01-01 12:00:00+00', '2026-07-15 12:00:00+00');

update public.profiles set language = 'fr' where id = '00000000-0000-0000-0000-0000000000d1';
update public.profiles set language = 'en' where id = '00000000-0000-0000-0000-0000000000d9';

insert into auth.sessions (id, user_id, created_at, updated_at, refreshed_at) values
  (gen_random_uuid(), '00000000-0000-0000-0000-0000000000d4',
     '2025-01-01 12:00:00+00', '2025-01-01 12:00:00+00', '2026-12-01 12:00:00'),
  (gen_random_uuid(), '00000000-0000-0000-0000-0000000000d6',
     '2025-01-01 12:00:00+00', '2029-05-10 12:00:00+00', '2029-05-10 12:00:00');

set local role service_role;
create temporary table bureau on commit drop as
  select * from public.apply_media_snapshot($json${
    "tmdb_id": 200015, "media_type": "movie", "title": "Bureau 15",
    "poster_path": null, "backdrop_path": null, "release_date": "2025-01-10", "run": null,
    "seasons": []}$json$::jsonb);
reset role;
insert into public.watch_entries (user_id, media_id, status, rating)
  select '00000000-0000-0000-0000-0000000000d5', id, 'completed', 4 from bureau;
alter table public.watch_entries disable trigger watch_entries_set_updated_at;
update public.watch_entries set updated_at = '2027-03-01 12:00:00+00'
 where user_id = '00000000-0000-0000-0000-0000000000d5';
alter table public.watch_entries enable trigger watch_entries_set_updated_at;

set local role service_role;
select set_config('app.now', '2025-01-01 05:15:00+00', true);
select public.record_inactivity_warning('00000000-0000-0000-0000-0000000000da', '2025-01-31');
select set_config('app.now', '2029-05-01 05:15:00+00', true);
select public.record_inactivity_warning('00000000-0000-0000-0000-0000000000d6', '2029-05-31');
select public.record_inactivity_warning('00000000-0000-0000-0000-0000000000d7', '2029-05-31');
select public.record_inactivity_warning('00000000-0000-0000-0000-0000000000d3', '2029-05-31');
select set_config('app.now', '2029-05-15 05:15:00+00', true);
select public.record_inactivity_warning('00000000-0000-0000-0000-0000000000d8', '2029-06-14');
reset role;
update auth.users set last_sign_in_at = '2025-01-30 12:00:00+00'
 where id = '00000000-0000-0000-0000-0000000000da';

select set_config('app.now', '2029-06-01 05:15:00+00', true);

select ok(not has_function_privilege('anon', 'public.inactive_users_to_warn(integer,text[])', 'execute'),
  'anon cannot list the Users to warn');
select ok(not has_function_privilege('authenticated', 'public.inactive_users_to_warn(integer,text[])', 'execute'),
  'a User or a Guest cannot list the Users to warn, nor read their emails');
select ok(not has_function_privilege('authenticated', 'public.record_inactivity_warning(uuid,date)', 'execute'),
  'a User cannot record a warning, which would let them schedule an erasure');
select ok(not has_function_privilege('authenticated', 'public.inactive_users_due_erasure(integer)', 'execute'),
  'a User cannot list the Users due for erasure');
select ok(has_function_privilege('service_role', 'public.inactive_users_to_warn(integer,text[])', 'execute')
      and has_function_privilege('service_role', 'public.record_inactivity_warning(uuid,date)', 'execute')
      and has_function_privilege('service_role', 'public.inactive_users_due_erasure(integer)', 'execute'),
  'the erase-inactive-users function (service_role) may run all three');
select ok(not has_table_privilege('service_role', 'private.inactivity_warnings', 'select'),
  'no role reads the warnings table but through the functions');

select is(
  (select schedule from cron.job where jobname = 'watchline-erase-inactive-users'),
  '15 5 * * *',
  'pg_cron runs the job once a day');
select ok(
  (select command like '%private.call_edge_function(''watchline-erase-inactive-users'', ''erase-inactive-users''%'
     from cron.job where jobname = 'watchline-erase-inactive-users'),
  'the job posts to the erase-inactive-users function, so its failures are reported');

set local role service_role;

select results_eq(
  $$select user_id, email, language::text, erase_on from public.inactive_users_to_warn(100)$$,
  $$values
    ('00000000-0000-0000-0000-0000000000da'::uuid, 'rose@test.local', 'en', '2029-07-01'::date),
    ('00000000-0000-0000-0000-0000000000d9'::uuid, 'paul@test.local', 'en', '2029-07-01'::date),
    ('00000000-0000-0000-0000-0000000000d1'::uuid, 'ines@test.local', 'fr', '2029-07-01'::date)$$,
  'the Users inactive for 3 years less 30 days are listed, the longest inactive first, in their Language, with the day they will be erased');

select ok(not exists (select 1 from public.inactive_users_to_warn(100)
                       where user_id = '00000000-0000-0000-0000-0000000000d2'),
  'a User inactive one second less than that is not warned');
select ok(not exists (select 1 from public.inactive_users_to_warn(100)
                       where user_id = '00000000-0000-0000-0000-0000000000d3'),
  'a Guest is not warned: they have their own cleanup');
select ok(not exists (select 1 from public.inactive_users_to_warn(100)
                       where user_id = '00000000-0000-0000-0000-0000000000d4'),
  'a User who only opened the app, refreshing their session, is not warned');
select ok(not exists (select 1 from public.inactive_users_to_warn(100)
                       where user_id = '00000000-0000-0000-0000-0000000000d5'),
  'a User who only wrote a Watch Entry is not warned');
select ok(not exists (select 1 from public.inactive_users_to_warn(100)
                       where user_id in ('00000000-0000-0000-0000-0000000000d7',
                                         '00000000-0000-0000-0000-0000000000d8')),
  'a User already warned is not warned again');

select is((select count(*)::int from public.inactive_users_to_warn(2)), 2,
  'one run lists no more Users than it asks for');
select results_eq(
  $$select user_id from public.inactive_users_to_warn(100, array['ines@test.local'])$$,
  $$values ('00000000-0000-0000-0000-0000000000d1'::uuid)$$,
  'given a list of addresses, as staging is, only those Users are warned');

select results_eq(
  'select user_id from public.inactive_users_due_erasure(100)',
  $$values ('00000000-0000-0000-0000-0000000000d7'::uuid)$$,
  'only the User warned 30 days ago who never came back is due for erasure');
select ok(not exists (select 1 from public.inactive_users_due_erasure(100)
                       where user_id = '00000000-0000-0000-0000-0000000000d6'),
  'a User who came back after the warning is not erased');
select ok(not exists (select 1 from public.inactive_users_due_erasure(100)
                       where user_id = '00000000-0000-0000-0000-0000000000d8'),
  'a User warned less than 30 days ago is not erased yet');
select ok(not exists (select 1 from public.inactive_users_due_erasure(100)
                       where user_id = '00000000-0000-0000-0000-0000000000d9'),
  'a User whose warning was never accepted by the email service is not erased');
select ok(not exists (select 1 from public.inactive_users_due_erasure(100)
                       where user_id = '00000000-0000-0000-0000-0000000000d3'),
  'a Guest is not erased, even with a warning on record: they have their own cleanup');
select ok(not exists (select 1 from public.inactive_users_due_erasure(100)
                       where user_id = '00000000-0000-0000-0000-0000000000da'),
  'a User who came back, then left again, is not erased on the old warning');

select public.record_inactivity_warning('00000000-0000-0000-0000-0000000000da', '2029-07-01');
select set_config('app.now', '2029-07-01 05:15:00+00', true);
select results_eq(
  'select user_id from public.inactive_users_due_erasure(100) order by user_id',
  $$values ('00000000-0000-0000-0000-0000000000d7'::uuid),
           ('00000000-0000-0000-0000-0000000000d8'::uuid),
           ('00000000-0000-0000-0000-0000000000da'::uuid)$$,
  'a new warning starts over, and is due on the day it names');
select is((select count(*)::int from public.inactive_users_due_erasure(1)), 1,
  'one run erases no more Users than it asks for');
reset role;

select set_config('app.now', '2029-07-01 05:15:00+00', true);
set local role service_role;
select public.record_inactivity_warning('00000000-0000-0000-0000-0000000000db', '2029-07-31');
select public.record_inactivity_warning('00000000-0000-0000-0000-0000000000dc', '2029-07-31');
select public.record_inactivity_warning('00000000-0000-0000-0000-0000000000dd', '2029-07-31');
reset role;
insert into auth.sessions (id, user_id, created_at, updated_at, refreshed_at) values
  (gen_random_uuid(), '00000000-0000-0000-0000-0000000000db',
     '2026-04-01 12:00:00+00', '2029-07-10 12:00:00+00', '2029-07-10 12:00:00');
update auth.users set last_sign_in_at = '2029-07-20 12:00:00+00'
 where id = '00000000-0000-0000-0000-0000000000dc';
insert into auth.sessions (id, user_id, created_at, updated_at, refreshed_at) values
  (gen_random_uuid(), '00000000-0000-0000-0000-0000000000dc',
     '2029-07-20 12:00:00+00', '2029-07-20 12:00:00+00', '2029-07-20 12:00:00');

select set_config('app.now', '2029-07-11 05:15:00+00', true);
set local role service_role;
select count(*) from public.inactive_users_due_erasure(100);
reset role;
delete from auth.sessions where user_id in ('00000000-0000-0000-0000-0000000000db',
                                            '00000000-0000-0000-0000-0000000000dc');

select set_config('app.now', '2029-07-31 05:15:00+00', true);
set local role service_role;
select ok(not exists (select 1 from public.inactive_users_due_erasure(100)
                       where user_id = '00000000-0000-0000-0000-0000000000db')
      and not exists (select 1 from public.inactive_users_to_warn(100)
                       where user_id = '00000000-0000-0000-0000-0000000000db'),
  'a User who opened the app after the warning, seen by a daily run, then signed out, is neither erased nor warned again');
select ok(not exists (select 1 from public.inactive_users_due_erasure(100)
                       where user_id = '00000000-0000-0000-0000-0000000000dc'),
  'a User who signed in again after the warning, then signed out before any run, is not erased');
select ok(exists (select 1 from public.inactive_users_due_erasure(100)
                   where user_id = '00000000-0000-0000-0000-0000000000dd'),
  'a User warned who never came back is still erased');
reset role;

delete from auth.users where id = '00000000-0000-0000-0000-0000000000d7';
select is((select count(*)::int from private.inactivity_warnings
            where user_id = '00000000-0000-0000-0000-0000000000d7'), 0,
  'an erased User leaves no warning behind');

select * from finish();
rollback;
