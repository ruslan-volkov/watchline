begin;
select plan(18);

select ok(not has_table_privilege('anon', 'private.analytics_erasures', 'select, insert, update, delete'),
  'anon can neither read nor write the queued analytics erasures');
select ok(not has_table_privilege('authenticated', 'private.analytics_erasures', 'select, insert, update, delete'),
  'authenticated (a User or a Guest) can neither read nor write the queued analytics erasures');
select ok(not has_table_privilege('service_role', 'private.analytics_erasures', 'select, insert, update, delete'),
  'service_role reaches the queue only through its functions');

select ok(not has_function_privilege('anon', 'public.queue_analytics_erasure(uuid)', 'execute'),
  'anon cannot queue an analytics erasure');
select ok(not has_function_privilege('authenticated', 'public.queue_analytics_erasure(uuid)', 'execute'),
  'authenticated cannot queue an analytics erasure');
select ok(not has_function_privilege('authenticated', 'public.queued_analytics_erasures(integer)', 'execute'),
  'authenticated cannot read the queued analytics erasures');
select ok(not has_function_privilege('anon', 'public.queued_analytics_erasures(integer)', 'execute'),
  'anon cannot read the queued analytics erasures');
select ok(not has_function_privilege('authenticated', 'public.complete_analytics_erasures(uuid[])', 'execute'),
  'authenticated cannot complete an analytics erasure');
select ok(not has_function_privilege('anon', 'public.complete_analytics_erasures(uuid[])', 'execute'),
  'anon cannot complete an analytics erasure');

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000e1', 'erin@test.local'),
  ('00000000-0000-0000-0000-0000000000e2', 'ezra@test.local'),
  ('00000000-0000-0000-0000-0000000000e3', 'esme@test.local');

select set_config('app.now', '2026-12-19 10:00:00+00', true);
set local role service_role;
select public.queue_analytics_erasure('00000000-0000-0000-0000-0000000000e2');
select set_config('app.now', '2026-12-19 10:05:00+00', true);
select public.queue_analytics_erasure('00000000-0000-0000-0000-0000000000e1');
select public.queue_analytics_erasure('00000000-0000-0000-0000-0000000000e3');
select lives_ok(
  $$select public.queue_analytics_erasure('00000000-0000-0000-0000-0000000000e1')$$,
  'queueing the same User twice is harmless, so Delete Account can be retried');
reset role;

delete from auth.users where id in (
  '00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000e2');

set local role service_role;
select is(
  (select array_agg(id) from public.queued_analytics_erasures(100) as id),
  array['00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-0000000000e1']::uuid[],
  'the queued erasures outlive their deleted Users, oldest first');
select is(
  (select array_agg(id) from public.queued_analytics_erasures(1) as id),
  array['00000000-0000-0000-0000-0000000000e2']::uuid[],
  'a run takes at most the limit it asks for');
select ok(
  '00000000-0000-0000-0000-0000000000e3'::uuid not in (select id from public.queued_analytics_erasures(100) as id),
  'a User whose deletion failed after the queueing is not erased from PostHog');

select public.complete_analytics_erasures(array['00000000-0000-0000-0000-0000000000e2']::uuid[]);
select is(
  (select array_agg(id) from public.queued_analytics_erasures(100) as id),
  array['00000000-0000-0000-0000-0000000000e1']::uuid[],
  'an erasure PostHog accepted leaves the queue, and only that one');
reset role;

select ok(has_function_privilege('service_role', 'public.queue_analytics_erasure(uuid)', 'execute'),
  'service_role, delete-account, queues an erasure');
select ok(has_function_privilege('service_role', 'public.queued_analytics_erasures(integer)', 'execute'),
  'service_role, erase-analytics, reads the queue');
select ok(has_function_privilege('service_role', 'public.complete_analytics_erasures(uuid[])', 'execute'),
  'service_role completes an erasure');

select is(
  (select command from cron.job where jobname = 'watchline-erase-analytics'),
  $$select private.call_edge_function('watchline-erase-analytics', 'erase-analytics', '{}')$$,
  'the retry job calls erase-analytics through the wrapper, so a failing run is reported');

select * from finish();
rollback;
