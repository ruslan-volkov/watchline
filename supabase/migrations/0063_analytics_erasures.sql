-- Delete Account left the person and their events in PostHog (#412). The delete-account
-- function now asks PostHog to delete them too, but PostHog being down, slow or not yet
-- configured must never stop or delay the account's deletion. So the User's id is queued
-- here before the User is deleted, the function tries PostHog once in the background, and
-- an hourly job (the erase-analytics function) retries every erasure still queued. A row
-- leaves the queue only once PostHog has accepted its request.
--
-- The row must outlive the User it names, so user_id carries no reference to auth.users:
-- a foreign key with `on delete cascade` would take it with the account, and one without
-- would stop the account's deletion. Rejected: keeping the row in public with a policy,
-- which would put a list of deleted Users one forgotten grant away from every client.
--
-- private.analytics_erasures is not served by PostgREST, and no role holds a grant on it.
-- The two Edge Functions reach it through four security definer functions only
-- service_role may run: delete-account queues, erase-analytics reads, completes and rejects. anon
-- and authenticated may run none of them, so they need no Guest refusal. Queueing twice is
-- a no-op, so a Delete Account the User retries after a failure keeps one row. The queue
-- hands out only Users that no longer exist: a row queued before a deletion that then failed
-- waits for the retry instead of erasing the analytics of an account still in use. "Now" reads
-- app.now, as in 0043, so pgTAP can order the queue.
--
-- PostHog can refuse a whole request over one id. The function then sends the ids one by one
-- and marks those still refused, so last_rejected_at keeps them queued but apart: the queue
-- hands out the others first, in a batch the refused ones can no longer spoil, then the
-- refused ones, the longest-waiting first, so each gets its turn when a run can't retry all.
-- Rejected: moving queued_at forward instead, which would lose how long an erasure has waited.
--
-- The job goes through private.call_edge_function (0060), so a failing run is counted and
-- reported like the other jobs. cron.schedule upserts on the job name, so replaying is safe.

create table private.analytics_erasures (
  user_id uuid primary key,
  queued_at timestamptz not null,
  last_rejected_at timestamptz
);

create index analytics_erasures_turn_idx on private.analytics_erasures (last_rejected_at nulls first, queued_at);

alter table private.analytics_erasures enable row level security;
revoke all on private.analytics_erasures from public, anon, authenticated, service_role;

create or replace function public.queue_analytics_erasure(p_user_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
  insert into private.analytics_erasures (user_id, queued_at)
  values (p_user_id, coalesce(nullif(current_setting('app.now', true), '')::timestamptz, now()))
  on conflict (user_id) do nothing;
$$;

revoke execute on function public.queue_analytics_erasure(uuid) from public, anon, authenticated;
grant execute on function public.queue_analytics_erasure(uuid) to service_role;

create or replace function public.queued_analytics_erasures(p_limit integer)
returns table (user_id uuid, rejected boolean)
language sql
stable
security definer
set search_path = public
as $$
  select e.user_id, e.last_rejected_at is not null from private.analytics_erasures e
  where not exists (select 1 from auth.users u where u.id = e.user_id)
  order by e.last_rejected_at nulls first, e.queued_at, e.user_id limit p_limit;
$$;

revoke execute on function public.queued_analytics_erasures(integer) from public, anon, authenticated;
grant execute on function public.queued_analytics_erasures(integer) to service_role;

create or replace function public.complete_analytics_erasures(p_user_ids uuid[])
returns void
language sql
security definer
set search_path = public
as $$
  delete from private.analytics_erasures where user_id = any (p_user_ids);
$$;

revoke execute on function public.complete_analytics_erasures(uuid[]) from public, anon, authenticated;
grant execute on function public.complete_analytics_erasures(uuid[]) to service_role;

create or replace function public.reject_analytics_erasures(p_user_ids uuid[])
returns void
language sql
security definer
set search_path = public
as $$
  update private.analytics_erasures
     set last_rejected_at = coalesce(nullif(current_setting('app.now', true), '')::timestamptz, now())
   where user_id = any (p_user_ids);
$$;

revoke execute on function public.reject_analytics_erasures(uuid[]) from public, anon, authenticated;
grant execute on function public.reject_analytics_erasures(uuid[]) to service_role;

-- A run that retries one by one outlasts the default 5 s, which would count it as failed.
select cron.schedule(
  'watchline-erase-analytics',
  '20 * * * *',
  $job$select private.call_edge_function('watchline-erase-analytics', 'erase-analytics', '{}', 120000)$job$
);
