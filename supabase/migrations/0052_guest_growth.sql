-- ADR 0007 ships Guests without a CAPTCHA: Supabase's CAPTCHA covers every auth endpoint
-- of the project, mobile sign-in included. Abuse is bounded by the 30-per-hour IP limit on
-- anonymous sign-ins, the creation on first write and the 30-day cleanup (0043). What is
-- left is someone creating Guests in bulk, or tracking many Media to grow the copy of the
-- Catalogue. Turnstile is added when the numbers below pass the threshold in ADR 0007;
-- this migration is what gives those numbers.
--
-- Guests created per day. auth.users cannot give it after the fact: the cleanup deletes
-- Guests, and a Guest who signs up stops being anonymous, so counting anonymous rows by
-- created_at undercounts exactly when abuse is cleaned up. A trigger on auth.users counts
-- each Guest into private.guest_creations as GoTrue inserts them, by the UTC day of
-- created_at, and the count stays whatever happens to the Guest. Counting starts with this
-- migration: there is no backfill, since the anonymous rows left today would mix that
-- undercount into the exact one. Rejected: GoTrue's auth.audit_log_entries, which is not a
-- public API and which hosted projects can stop writing to; a row per Guest, which keeps
-- an id the cleanup has deleted and grows with the abuse it measures.
--
-- Catalogue rows tracked only by Guests: Media with at least one Watch Entry, all of them
-- a Guest's (auth.users.is_anonymous), with their Seasons and Episodes. That is a reading
-- of now, not a history, so it is a function, not a table. Untracked Media are counted
-- next to it: the cleanup leaves a deleted Guest's Media untracked (0043), and Untrack
-- does the same for anyone, so that count bounds what Guests left behind.
--
-- Both functions live in `private`, so PostgREST serves neither, and only their owner runs
-- them: a person reads them in the SQL editor of each hosted project, which runs as
-- postgres. They run as the invoker, who already reads auth.users. "Today" reads app.now,
-- as in 0043, so pgTAP can pin the clock.

create table private.guest_creations (
  day date primary key,
  guests integer not null check (guests > 0)
);

alter table private.guest_creations enable row level security;
revoke all on private.guest_creations from public, anon, authenticated, service_role;

-- Security definer: GoTrue inserts as supabase_auth_admin, which may not write to private.
-- created_at has no default in auth.users, and a null day would fail the sign-in itself.
create or replace function private.count_guest_creation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into private.guest_creations as c (day, guests)
  values ((coalesce(new.created_at, now()) at time zone 'UTC')::date, 1)
  on conflict (day) do update set guests = c.guests + 1;
  return new;
end;
$$;

revoke execute on function private.count_guest_creation() from public, anon, authenticated, service_role;

create trigger on_auth_guest_created
after insert on auth.users
for each row when (new.is_anonymous)
execute function private.count_guest_creation();

-- The last p_days UTC days, today included, oldest first, a day with no Guest at 0.
create or replace function private.guests_created_per_day(p_days integer)
returns table (day date, guests integer)
language plpgsql
stable
security invoker
set search_path = public
as $$
declare
  v_today date :=
    (coalesce(nullif(current_setting('app.now', true), '')::timestamptz, now())
      at time zone 'UTC')::date;
begin
  if p_days is null or p_days < 1 then
    raise exception 'p_days must be 1 or more' using errcode = '22023';
  end if;
  return query
    select d::date, coalesce(c.guests, 0)
      from generate_series(v_today - (p_days - 1), v_today, interval '1 day') as d
      left join private.guest_creations c on c.day = d::date
     order by d;
end;
$$;

revoke execute on function private.guests_created_per_day(integer) from public, anon, authenticated, service_role;

create or replace function private.guest_only_catalogue()
returns table (media integer, seasons integer, episodes integer, untracked_media integer)
language sql
stable
security invoker
set search_path = public
as $$
  with guest_only as (
    select w.media_id
      from public.watch_entries w
      join auth.users u on u.id = w.user_id
     group by w.media_id
    having bool_and(u.is_anonymous)
  )
  select
    (select count(*)::int from guest_only),
    (select count(*)::int from public.seasons s where s.media_id in (select media_id from guest_only)),
    (select count(*)::int from public.episodes e where e.media_id in (select media_id from guest_only)),
    (select count(*)::int from public.media m
      where not exists (select 1 from public.watch_entries w where w.media_id = m.id));
$$;

revoke execute on function private.guest_only_catalogue() from public, anon, authenticated, service_role;
