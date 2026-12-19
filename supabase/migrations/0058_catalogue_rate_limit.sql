-- The catalogue Edge Function is public (verify_jwt off, the anon key only, ADR 0005), and
-- it spends Watchline's TMDB rate limit on every request. Waiting for a measurement of abuse
-- would mean learning of it after TMDB's limit had been spent in Watchline's name, so the
-- function caps each caller's IP now: a fixed window of requests counted here.
--
-- private.catalogue_requests holds one row per IP and window, so PostgREST serves none of
-- it. public.count_catalogue_request adds one request and returns the count in the same
-- upsert, so two requests at once can't both read the old count. It is security definer
-- because service_role, the function's only caller, has no grant on the table; anon and
-- authenticated may not run it, so it needs no Guest refusal. The window length is an
-- argument: the cap and its window live in one constant, CATALOGUE_CAP in the function's cap.ts.
-- Windows start on the clock (every ten minutes from the epoch), so the handler works out
-- Retry-After without asking. "Now" reads app.now, as in 0043, so pgTAP can pin the clock.
--
-- The IP is text, not inet: it comes from a header, and a value that doesn't parse must
-- still be counted rather than fail the request. Rejected: a window per IP starting at its
-- first request, which needs a read before the write; an in-memory counter in the
-- function, which each Edge Function instance would keep apart.
--
-- A pg_cron job deletes the windows that have ended, once an hour, so the table holds at
-- most an hour of callers. cron.schedule upserts on the job name, so replaying is safe.

create table private.catalogue_requests (
  ip text not null,
  window_ends_at timestamptz not null,
  requests integer not null check (requests > 0),
  primary key (ip, window_ends_at)
);

alter table private.catalogue_requests enable row level security;
revoke all on private.catalogue_requests from public, anon, authenticated, service_role;

create or replace function public.count_catalogue_request(p_ip text, p_window_seconds integer)
returns integer
language sql
security definer
set search_path = public
as $$
  insert into private.catalogue_requests as r (ip, window_ends_at, requests)
  values (
    p_ip,
    to_timestamp(
      (floor(extract(epoch from coalesce(nullif(current_setting('app.now', true), '')::timestamptz, now()))
        / p_window_seconds) + 1) * p_window_seconds),
    1)
  on conflict (ip, window_ends_at) do update set requests = r.requests + 1
  returning requests;
$$;

revoke execute on function public.count_catalogue_request(text, integer) from public, anon, authenticated;
grant execute on function public.count_catalogue_request(text, integer) to service_role;

create or replace function private.delete_old_catalogue_requests()
returns void
language sql
security invoker
set search_path = public
as $$
  delete from private.catalogue_requests
   where window_ends_at <= coalesce(nullif(current_setting('app.now', true), '')::timestamptz, now());
$$;

revoke execute on function private.delete_old_catalogue_requests() from public, anon, authenticated, service_role;

select cron.schedule(
  'watchline-delete-old-catalogue-requests',
  '7 * * * *',
  $job$ select private.delete_old_catalogue_requests(); $job$
);
