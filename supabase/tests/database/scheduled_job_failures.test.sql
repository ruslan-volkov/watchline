begin;
select plan(28);

select ok(not has_function_privilege('anon', 'private.call_edge_function(text, text, jsonb, integer)', 'execute'),
  'anon cannot call an Edge Function through the wrapper');
select ok(not has_function_privilege('authenticated', 'private.call_edge_function(text, text, jsonb, integer)', 'execute'),
  'authenticated (a User or a Guest) cannot call an Edge Function through the wrapper');
select ok(not has_function_privilege('anon', 'private.scheduled_job_failures()', 'execute'),
  'anon cannot read the scheduled job failures');
select ok(not has_function_privilege('authenticated', 'private.scheduled_job_failures()', 'execute'),
  'authenticated cannot read the scheduled job failures');
select ok(not has_function_privilege('anon', 'private.send_scheduled_job_failures()', 'execute'),
  'anon cannot send the scheduled_job_failed events');
select ok(not has_function_privilege('authenticated', 'private.send_scheduled_job_failures()', 'execute'),
  'authenticated cannot send the scheduled_job_failed events');
select ok(not has_function_privilege('anon', 'private.send_posthog_event(text, jsonb)', 'execute'),
  'anon cannot send a PostHog event');
select ok(not has_function_privilege('authenticated', 'private.send_posthog_event(text, jsonb)', 'execute'),
  'authenticated cannot send a PostHog event');
select ok(not has_table_privilege('authenticated', 'private.scheduled_requests', 'select'),
  'authenticated cannot read the request-to-job records');
select ok(not has_table_privilege('anon', 'private.scheduled_requests', 'insert'),
  'anon cannot write a request-to-job record');

select is(
  (select command from cron.job where jobname = 'watchline-daily-digest'),
  $$select private.call_edge_function('watchline-daily-digest', 'daily-digest', '{}')$$,
  'the Daily Digest job calls its Edge Function through the wrapper');
select is(
  (select command from cron.job where jobname = 'watchline-sync-nightly'),
  $$select private.call_edge_function('watchline-sync-nightly', 'sync-media', '{"cadence": "nightly"}', 150000)$$,
  'the nightly Catalogue sync job calls its Edge Function through the wrapper');
select is(
  (select command from cron.job where jobname = 'watchline-sync-weekly'),
  $$select private.call_edge_function('watchline-sync-weekly', 'sync-media', '{"cadence": "weekly"}', 150000)$$,
  'the weekly Catalogue sync job calls its Edge Function through the wrapper');
select is(
  (select count(*)::int from cron.job where command like '%net.http_post%'), 0,
  'no scheduled job calls net.http_post directly, so every request is recorded against its job');
select is(
  (select schedule from cron.job where jobname = 'watchline-scheduled-job-failures'), '5 * * * *',
  'the failure collector runs hourly, five minutes past the hour');
select is(
  (select command from cron.job where jobname = 'watchline-scheduled-job-failures'),
  'select private.send_scheduled_job_failures()',
  'the collector job sends the events through the function');

create temporary table wrapped on commit drop as
  select private.call_edge_function('watchline-sync-weekly', 'sync-media', '{"cadence": "weekly"}', 150000) as id;
select ok(
  (select q.url = (select decrypted_secret from vault.decrypted_secrets where name = 'project_url')
                  || '/functions/v1/sync-media'
      and q.headers->>'x-cron-secret'
          = (select decrypted_secret from vault.decrypted_secrets where name = 'digest_cron_secret')
      and convert_from(q.body, 'UTF8')::jsonb = '{"cadence": "weekly"}'::jsonb
      and q.timeout_milliseconds = 150000
     from net.http_request_queue q join wrapped w on w.id = q.id),
  'the wrapper posts to the Edge Function with the cron secret, the body and the timeout');
select results_eq(
  $$ select r.job_name from private.scheduled_requests r join wrapped w on w.id = r.request_id $$,
  $$ values ('watchline-sync-weekly'::text) $$,
  'the wrapper records the request id against the job name');

select set_config('app.now', '2026-12-03 12:05:00+00', true);

insert into private.scheduled_requests (request_id, job_name, requested_at) values
  (990000001, 'watchline-daily-digest', '2026-12-03 11:00:00+00'),
  (990000002, 'watchline-daily-digest', '2026-12-03 11:00:00+00'),
  (990000003, 'watchline-daily-digest', '2026-12-03 11:00:00+00'),
  (990000004, 'watchline-daily-digest', '2026-12-03 10:00:00+00'),
  (990000005, 'watchline-sync-nightly', '2026-12-03 11:30:00+00'),
  (990000006, 'watchline-sync-weekly', '2026-12-03 11:40:00+00'),
  (990000007, 'watchline-daily-digest', '2026-12-03 12:00:00+00'),
  (990000008, 'watchline-sync-weekly', '2026-12-03 11:45:00+00'),
  (990000010, 'watchline-daily-digest', '2026-12-03 06:04:59+00'),
  (990000011, 'watchline-daily-digest', '2026-12-03 06:05:00+00');
insert into net._http_response (id, status_code, timed_out, error_msg, created) values
  (990000001, 500, false, null, '2026-12-03 11:00:05+00'),
  (990000002, 200, false, null, '2026-12-03 11:00:05+00'),
  (990000003, 401, false, null, '2026-12-03 11:59:59+00'),
  (990000004, 500, false, null, '2026-12-03 10:59:59+00'),
  (990000005, null, true, 'Timeout of 150000 ms reached', '2026-12-03 11:32:30+00'),
  (990000006, 204, false, null, '2026-12-03 11:40:02+00'),
  (990000007, 500, false, null, '2026-12-03 12:00:05+00'),
  (990000008, null, false, 'Couldn''t resolve host name', '2026-12-03 11:45:01+00'),
  (990000009, 500, false, null, '2026-12-03 11:30:00+00');

insert into cron.job_run_details (runid, jobid, username, status, start_time, end_time) values
  (990000001, (select jobid from cron.job where jobname = 'watchline-delete-inactive-guests'),
    current_user, 'failed', '2026-12-03 11:30:00+00', '2026-12-03 11:30:01+00'),
  (990000002, (select jobid from cron.job where jobname = 'watchline-delete-inactive-guests'),
    current_user, 'succeeded', '2026-12-03 11:31:00+00', '2026-12-03 11:31:01+00'),
  (990000003, (select jobid from cron.job where jobname = 'watchline-delete-inactive-guests'),
    current_user, 'failed', '2026-12-03 10:30:00+00', '2026-12-03 10:30:01+00'),
  (990000004, (select jobid from cron.job where jobname = 'watchline-daily-digest'),
    current_user, 'failed', '2026-12-03 11:00:00+00', '2026-12-03 11:00:00.1+00'),
  (990000005, (select jobid from cron.job where jobname = 'watchline-scheduled-job-failures'),
    current_user, 'failed', '2026-12-03 11:05:00+00', '2026-12-03 11:05:01+00');

select results_eq(
  $$ select job_name, failures from private.scheduled_job_failures()
      where job_name in ('watchline-daily-digest', 'watchline-sync-nightly',
                         'watchline-sync-weekly', 'watchline-delete-inactive-guests',
                         'watchline-scheduled-job-failures')
      order by job_name $$,
  $$ values ('watchline-daily-digest'::text, 3),
            ('watchline-delete-inactive-guests'::text, 1),
            ('watchline-sync-nightly'::text, 1),
            ('watchline-sync-weekly'::text, 1) $$,
  'one row per failing job with its count of the past clock hour''s failures (11:00 to 12:00 at 12:05), 2xx responses and unrecorded requests ignored');
select is(
  (select failures from private.scheduled_job_failures() where job_name = 'watchline-sync-nightly'), 1,
  'a timed-out request counts as a failure');
select is(
  (select failures from private.scheduled_job_failures() where job_name = 'watchline-delete-inactive-guests'), 1,
  'a failed cron run counts as a failure, but not one from before the past hour');
select is(
  (select count(*)::int from private.scheduled_job_failures() where job_name = 'watchline-scheduled-job-failures'), 0,
  'the collector does not report its own failed runs');

create temporary table queued_before on commit drop as
  select count(*)::int as n from net.http_request_queue;
select is(private.send_scheduled_job_failures(), 0, 'with no PostHog key in Vault, nothing is sent');
select is((select count(*)::int from net.http_request_queue), (select n from queued_before),
  'and no request is queued');

select vault.create_secret('staging', 'app_env');
select is(private.send_posthog_event('scheduled_job_failed', '{}'), false,
  'with app_env but no PostHog key, the shared send sends nothing');
select vault.create_secret('phc_test_key', 'posthog_project_key');
select private.send_scheduled_job_failures();
select results_eq(
  $$ select convert_from(body, 'UTF8')::jsonb #>> '{event}',
            convert_from(body, 'UTF8')::jsonb #>> '{properties,job_name}',
            (convert_from(body, 'UTF8')::jsonb #>> '{properties,failures}')::int,
            convert_from(body, 'UTF8')::jsonb #>> '{properties,app_env}'
       from net.http_request_queue
      where url = 'https://eu.i.posthog.com/i/v0/e/'
        and convert_from(body, 'UTF8')::jsonb #>> '{properties,job_name}' = 'watchline-daily-digest' $$,
  $$ values ('scheduled_job_failed'::text, 'watchline-daily-digest'::text, 3, 'staging'::text) $$,
  'one scheduled_job_failed event per failing job is queued for PostHog, with its count and app_env');
select results_eq(
  $$ select convert_from(body, 'UTF8')::jsonb #>> '{api_key}',
            convert_from(body, 'UTF8')::jsonb #>> '{distinct_id}',
            convert_from(body, 'UTF8')::jsonb #>> '{properties,$process_person_profile}'
       from net.http_request_queue
      where url = 'https://eu.i.posthog.com/i/v0/e/'
        and convert_from(body, 'UTF8')::jsonb #>> '{event}' = 'scheduled_job_failed'
      limit 1 $$,
  $$ values ('phc_test_key'::text, 'watchline-database'::text, 'false'::text) $$,
  'the events go through the shared PostHog send, with the project key and no person profile');

select is(
  (select array_agg(request_id order by request_id) from private.scheduled_requests
    where request_id between 990000001 and 990000011),
  array[990000001, 990000002, 990000003, 990000004, 990000005, 990000006, 990000007, 990000008,
        990000011]::bigint[],
  'the send prunes request-to-job records older than the 6 hours pg_net keeps responses, and only those');

select * from finish();
rollback;
