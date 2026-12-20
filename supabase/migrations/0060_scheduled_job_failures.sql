-- A scheduled job that failed told nobody. The Daily Digest and the Catalogue syncs post to
-- their Edge Functions through pg_net, which keeps each answer in net._http_response for 6
-- hours and then deletes it, and a job whose SQL raised left only a `failed` row in
-- cron.job_run_details. Unless someone looked within those 6 hours, a 500 from daily-digest
-- or a sync timing out went unseen. Now an hourly collector sends PostHog one
-- `scheduled_job_failed` event per failing job (ADR 0033), with the job's name and its count
-- of failures, so an alert can fire on it.
--
-- Request to job. A pg_net response carries only the request id, not the job that made it.
-- So every job that calls an Edge Function now goes through private.call_edge_function(),
-- which makes the request as the jobs did (the `project_url` and `digest_cron_secret` Vault
-- secrets, 0018 and 0027) and records the request id against the job name in
-- private.scheduled_requests. The job passes its own name: pg_cron does not tell a command
-- which job runs it. Rejected: matching responses to jobs by time, which breaks as soon as
-- two jobs run in the same minute (the hourly digest and the 02:00 nightly sync do).
--
-- A failure is a recorded request whose response is not 2xx (a timeout or a connection
-- error has no status at all), or a cron run with status `failed`, which is where a job
-- that raised before its request (a missing Vault secret) shows up. The window is the
-- previous complete clock hour of app.now, not the 60 minutes before it, so consecutive
-- runs neither overlap nor leave a gap and a failure is counted once. The job runs at five
-- past the hour, by which time the slowest request (a sync, 150 s) has its answer. A
-- response is dated by its arrival, a cron run by its end.
--
-- No loop. The collector's own send to PostHog uses net.http_post directly and is not
-- recorded, and its own failed runs are left out: a failing collector reporting through
-- itself would report nothing, or report itself every hour. The daily database event
-- (0059) is not recorded either: it also posts to PostHog, and its absence is its alert.
--
-- The events are built by private.scheduled_job_failures(), apart from the send, so pgTAP
-- checks them. The send is 0059's, moved into private.send_posthog_event() so both events
-- share it: it reads the `posthog_project_key` and `app_env` Vault secrets, adds app_env to
-- the properties, and sends nothing when either is missing, so the local stack never does.
-- private.send_database_daily() now calls it, and sends what it sent before. Each run also
-- deletes the request records older than the 6 hours pg_net keeps responses: past that
-- there is nothing left to join them to.
--
-- Everything lives in `private`, so PostgREST serves none of it, and only its owner runs it:
-- pg_cron runs the jobs as postgres, who reads Vault, pg_net and pg_cron's tables, so the
-- functions run as the invoker.

create table private.scheduled_requests (
  request_id bigint primary key,
  job_name text not null,
  requested_at timestamptz not null default now()
);

create index scheduled_requests_requested_at_idx on private.scheduled_requests (requested_at);

alter table private.scheduled_requests enable row level security;
revoke all on private.scheduled_requests from public, anon, authenticated, service_role;

create or replace function private.call_edge_function(
  p_job_name text,
  p_function text,
  p_body jsonb,
  p_timeout_milliseconds integer default 5000
)
returns bigint
language plpgsql
volatile
security invoker
set search_path = public
as $$
declare
  v_request_id bigint;
begin
  -- As before, a missing project_url makes the request fail, and the run with it, so the
  -- collector counts it from cron.job_run_details.
  v_request_id := net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url')
           || '/functions/v1/' || p_function,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'digest_cron_secret')
    ),
    body := p_body,
    timeout_milliseconds := p_timeout_milliseconds
  );
  insert into private.scheduled_requests (request_id, job_name) values (v_request_id, p_job_name);
  return v_request_id;
end;
$$;

revoke execute on function private.call_edge_function(text, text, jsonb, integer)
  from public, anon, authenticated, service_role;

create or replace function private.scheduled_job_failures()
returns table (job_name text, failures integer)
language plpgsql
stable
security invoker
set search_path = public
as $$
declare
  v_end timestamptz := date_trunc('hour',
    coalesce(nullif(current_setting('app.now', true), '')::timestamptz, now()));
  v_start timestamptz := v_end - interval '1 hour';
begin
  return query
  select f.job_name, count(*)::integer
    from (
      select r.job_name
        from net._http_response res
        join private.scheduled_requests r on r.request_id = res.id
       where res.created >= v_start and res.created < v_end
         and (res.status_code is null or res.status_code not between 200 and 299)
      union all
      select j.jobname::text
        from cron.job_run_details d
        join cron.job j on j.jobid = d.jobid
       where d.status = 'failed'
         and coalesce(d.end_time, d.start_time) >= v_start
         and coalesce(d.end_time, d.start_time) < v_end
         and j.jobname <> 'watchline-scheduled-job-failures'
    ) f
   group by f.job_name
   order by f.job_name;
end;
$$;

revoke execute on function private.scheduled_job_failures() from public, anon, authenticated, service_role;

create or replace function private.send_posthog_event(p_event text, p_properties jsonb)
returns boolean
language plpgsql
volatile
security invoker
set search_path = public
as $$
declare
  v_key text := (select decrypted_secret from vault.decrypted_secrets
                  where name = 'posthog_project_key');
  v_app_env text := (select decrypted_secret from vault.decrypted_secrets where name = 'app_env');
begin
  if coalesce(v_key, '') = '' or coalesce(v_app_env, '') = '' then
    return false;
  end if;
  perform net.http_post(
    url := 'https://eu.i.posthog.com/i/v0/e/',
    headers := jsonb_build_object('Content-Type', 'application/json'),
    body := jsonb_build_object(
      'api_key', v_key,
      'event', p_event,
      'distinct_id', 'watchline-database',
      'properties', p_properties
        || jsonb_build_object('app_env', v_app_env, '$process_person_profile', false)
    )
  );
  return true;
end;
$$;

revoke execute on function private.send_posthog_event(text, jsonb)
  from public, anon, authenticated, service_role;

create or replace function private.send_database_daily()
returns boolean
language plpgsql
volatile
security invoker
set search_path = public
as $$
begin
  return private.send_posthog_event('database_daily', private.database_daily_properties());
end;
$$;

revoke execute on function private.send_database_daily() from public, anon, authenticated, service_role;

create or replace function private.send_scheduled_job_failures()
returns integer
language plpgsql
volatile
security invoker
set search_path = public
as $$
declare
  v_now timestamptz := coalesce(nullif(current_setting('app.now', true), '')::timestamptz, now());
  v_sent integer := 0;
  v_failure record;
begin
  delete from private.scheduled_requests where requested_at < v_now - interval '6 hours';

  for v_failure in select * from private.scheduled_job_failures() loop
    if not private.send_posthog_event('scheduled_job_failed', jsonb_build_object(
      'job_name', v_failure.job_name,
      'failures', v_failure.failures
    )) then
      return 0;
    end if;
    v_sent := v_sent + 1;
  end loop;
  return v_sent;
end;
$$;

revoke execute on function private.send_scheduled_job_failures() from public, anon, authenticated, service_role;

-- cron.schedule upserts on the job name, so these replace the commands of 0018 and 0027 in
-- place (same names, same schedules), and replaying this is safe.
select cron.schedule(
  'watchline-daily-digest',
  '0 * * * *',
  $job$select private.call_edge_function('watchline-daily-digest', 'daily-digest', '{}')$job$
);

-- A run takes longer than pg_net's 5-second default, so the request waits up to the
-- function's own limit (150 s), as in 0027.
select cron.schedule(
  'watchline-sync-nightly',
  '0 2 * * *',
  $job$select private.call_edge_function('watchline-sync-nightly', 'sync-media', '{"cadence": "nightly"}', 150000)$job$
);

select cron.schedule(
  'watchline-sync-weekly',
  '0 3 * * 1',
  $job$select private.call_edge_function('watchline-sync-weekly', 'sync-media', '{"cadence": "weekly"}', 150000)$job$
);

select cron.schedule(
  'watchline-scheduled-job-failures',
  '5 * * * *',
  'select private.send_scheduled_job_failures()'
);
