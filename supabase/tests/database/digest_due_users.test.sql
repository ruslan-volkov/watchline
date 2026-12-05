-- Who the Daily Digest is due for this hour, a page at a time.
-- Run with `supabase test db` (needs `supabase start`).
begin;
select plan(8);

-- ============ Fixtures (as the table owner, RLS bypassed) ============
-- The clock: 08:30 UTC is 09:30 in Paris, 17:30 in Tokyo and 00:30 in Los Angeles.
select set_config('app.now', '2026-12-01 08:30:00+00', true);

-- Everyone has a device unless said otherwise.
--   a paris:    09:00 in Europe/Paris                       -> due
--   b la:       09:00 in America/Los_Angeles                -> not due (00:30 there)
--   c tokyo:    17:00 in Asia/Tokyo                         -> due
--   d midnight: 00:15 in America/Los_Angeles                -> due (hour 0)
--   e invalid:  09:00 in a zone that doesn't exist          -> due (Paris)
--   f missing:  09:00 with no zone                          -> due (Paris)
--   7 off:      09:00 in Paris, Digest switched off          -> not due
--   8 nodevice: 09:00 in Paris, no device                    -> not due
--   9 later:    10:00 in Paris                               -> not due
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'paris@test.local'),
  ('00000000-0000-0000-0000-00000000000b', 'la@test.local'),
  ('00000000-0000-0000-0000-00000000000c', 'tokyo@test.local'),
  ('00000000-0000-0000-0000-00000000000d', 'midnight@test.local'),
  ('00000000-0000-0000-0000-00000000000e', 'invalid@test.local'),
  ('00000000-0000-0000-0000-00000000000f', 'missing@test.local'),
  ('00000000-0000-0000-0000-000000000007', 'off@test.local'),
  ('00000000-0000-0000-0000-000000000008', 'nodevice@test.local'),
  ('00000000-0000-0000-0000-000000000009', 'later@test.local');

update public.profiles set timezone = 'Europe/Paris', digest_time = '09:00'
  where id in ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000008');
update public.profiles set timezone = 'America/Los_Angeles', digest_time = '09:00'
  where id = '00000000-0000-0000-0000-00000000000b';
update public.profiles set timezone = 'Asia/Tokyo', digest_time = '17:00'
  where id = '00000000-0000-0000-0000-00000000000c';
update public.profiles set timezone = 'America/Los_Angeles', digest_time = '00:15'
  where id = '00000000-0000-0000-0000-00000000000d';
update public.profiles set timezone = 'Mars/Olympus_Mons', digest_time = '09:00'
  where id = '00000000-0000-0000-0000-00000000000e';
update public.profiles set timezone = '', digest_time = '09:00'
  where id = '00000000-0000-0000-0000-00000000000f';
update public.profiles set timezone = 'Europe/Paris', digest_time = '09:00', digest_enabled = false
  where id = '00000000-0000-0000-0000-000000000007';
update public.profiles set timezone = 'Europe/Paris', digest_time = '10:00'
  where id = '00000000-0000-0000-0000-000000000009';

insert into public.push_tokens (user_id, token)
  select id, 'phone-' || id from auth.users
   where id <> '00000000-0000-0000-0000-000000000008';

-- ============ The Edge Functions' role reads who is due ============
set local role service_role;

select is(
  array(select user_id from public.digest_due_users(null, 100)),
  array['00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000c',
        '00000000-0000-0000-0000-00000000000d', '00000000-0000-0000-0000-00000000000e',
        '00000000-0000-0000-0000-00000000000f']::uuid[],
  'the due users are those whose local hour is their Digest hour, the Digest on and a device, in id order');

select is(
  array(select user_id from public.digest_due_users('00000000-0000-0000-0000-00000000000c', 2)),
  array['00000000-0000-0000-0000-00000000000d', '00000000-0000-0000-0000-00000000000e']::uuid[],
  'a page starts after the given user and holds at most the page size');

select is(
  (select count(*)::int from public.digest_due_users('00000000-0000-0000-0000-00000000000f', 100)),
  0, 'past the last due user there is nothing left');

-- An hour later it's 10:30 in Paris: only `later` is due, and the clock is app.now's.
select set_config('app.now', '2026-12-01 09:30:00+00', true);
select is(
  array(select user_id from public.digest_due_users(null, 100)),
  array['00000000-0000-0000-0000-000000000009']::uuid[],
  'the hour comes from app.now');
select set_config('app.now', '2026-12-01 08:30:00+00', true);
reset role;

-- ============ More than 1000 due users, paged through ============
insert into auth.users (id, email)
  select gen_random_uuid(), 'crowd' || n || '@test.local' from generate_series(1, 1200) as n;
update public.profiles set timezone = 'Europe/Paris', digest_time = '09:00'
  where id in (select id from auth.users where email like 'crowd%');
insert into public.push_tokens (user_id, token)
  select id, 'phone-' || id from auth.users where email like 'crowd%';

create function pg_temp.page_through(page_size int)
returns table (pages int, users int, distinct_users int)
language plpgsql as $$
declare
  v_after uuid := null;
  v_page uuid[];
  v_all uuid[] := '{}';
  v_pages int := 0;
begin
  loop
    v_page := array(select d.user_id from public.digest_due_users(v_after, page_size) d);
    exit when cardinality(v_page) = 0;
    v_pages := v_pages + 1;
    v_all := v_all || v_page;
    v_after := v_page[cardinality(v_page)];
  end loop;
  return query select v_pages, cardinality(v_all),
    (select count(distinct u)::int from unnest(v_all) u);
end $$;

set local role service_role;
select results_eq(
  $$ select * from pg_temp.page_through(500) $$,
  $$ values (3, 1205, 1205) $$,
  'paging 500 at a time reaches all 1205 due users once each');
select is(
  (select count(*)::int from public.digest_due_users(null, 1000)),
  1000, 'a page never holds more than its size');
reset role;

-- ============ Clients can't call it ============
set local role anon;
select throws_ok($$ select * from public.digest_due_users(null, 100) $$,
  '42501', null, 'anon cannot read who is due');
reset role;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ select * from public.digest_due_users(null, 100) $$,
  '42501', null, 'a signed-in user cannot read who is due');
reset role;

select * from finish();
rollback;
