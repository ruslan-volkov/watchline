-- 0048 makes a pair of users share one friendships row, whichever way. Before it, the
-- recipient's send made a second row in the other direction, so a database may already
-- hold both: 0048 resolves them by the Accept rule (GLOSSARY.md) before its unique index.
-- Replays 0048's cleanup over rows written before it.
-- Run with `supabase test db` (needs `supabase start`).
begin;
select plan(7);

drop index public.friendships_pair_key;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'a1@test.local'),
  ('00000000-0000-0000-0000-0000000000a2', 'a2@test.local'),
  ('00000000-0000-0000-0000-0000000000a3', 'a3@test.local'),
  ('00000000-0000-0000-0000-0000000000a4', 'a4@test.local'),
  ('00000000-0000-0000-0000-0000000000a5', 'a5@test.local'),
  ('00000000-0000-0000-0000-0000000000a6', 'a6@test.local');

insert into public.friendships (id, user_id, friend_id, status, created_at) values
  -- a1 and a2 each sent the other a request: a1 first.
  ('55555555-5555-5555-5555-555555555512',
   '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2', 'pending', '2026-01-01'),
  ('55555555-5555-5555-5555-555555555521',
   '00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-0000000000a1', 'pending', '2026-01-02'),
  -- a3 and a4 are Friends, and a4 later sent a3 a request too.
  ('55555555-5555-5555-5555-555555555534',
   '00000000-0000-0000-0000-0000000000a3', '00000000-0000-0000-0000-0000000000a4', 'accepted', '2026-01-01'),
  ('55555555-5555-5555-5555-555555555543',
   '00000000-0000-0000-0000-0000000000a4', '00000000-0000-0000-0000-0000000000a3', 'pending', '2026-01-02'),
  -- a5's request to a6 is older than a6's accepted one to a5.
  ('55555555-5555-5555-5555-555555555556',
   '00000000-0000-0000-0000-0000000000a5', '00000000-0000-0000-0000-0000000000a6', 'pending', '2026-01-01'),
  ('55555555-5555-5555-5555-555555555565',
   '00000000-0000-0000-0000-0000000000a6', '00000000-0000-0000-0000-0000000000a5', 'accepted', '2026-01-02'),
  -- a1 sent a3 a request, unanswered, with nothing the other way.
  ('55555555-5555-5555-5555-555555555513',
   '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a3', 'pending', '2026-01-03');

do $$
declare s text;
begin
  for s in
    select t.s from supabase_migrations.schema_migrations,
                    unnest(statements) with ordinality as t(s, i)
     where name = 'send_friend_request'
       and (t.s ~ '(^|\n)(update|delete from) public\.friendships'
            or t.s ~ 'create unique index friendships_pair_key')
     order by t.i
  loop
    execute s;
  end loop;
end;
$$;

select has_index('public', 'friendships', 'friendships_pair_key',
  'the one-row-per-pair index builds over rows written before it');
select results_eq(
  $$ select id, status::text from public.friendships
      where '00000000-0000-0000-0000-0000000000a1' in (user_id, friend_id)
        and '00000000-0000-0000-0000-0000000000a2' in (user_id, friend_id) $$,
  $$ values ('55555555-5555-5555-5555-555555555512'::uuid, 'accepted') $$,
  'two users who each sent the other a Friend Request are Friends, through the first one');
select results_eq(
  $$ select id, status::text from public.friendships
      where '00000000-0000-0000-0000-0000000000a3' in (user_id, friend_id)
        and '00000000-0000-0000-0000-0000000000a4' in (user_id, friend_id) $$,
  $$ values ('55555555-5555-5555-5555-555555555534'::uuid, 'accepted') $$,
  'a Friend Request next to a Friendship goes, and the Friendship stays');
select results_eq(
  $$ select id, status::text from public.friendships
      where '00000000-0000-0000-0000-0000000000a5' in (user_id, friend_id)
        and '00000000-0000-0000-0000-0000000000a6' in (user_id, friend_id) $$,
  $$ values ('55555555-5555-5555-5555-555555555565'::uuid, 'accepted') $$,
  'the Friendship stays even when the pending request next to it is older');
select results_eq(
  $$ select status::text, created_at from public.friendships
      where id = '55555555-5555-5555-5555-555555555512' $$,
  $$ values ('accepted', '2026-01-01'::timestamptz) $$,
  'the cleanup changes only the status of the row it Accepts');
select is(
  (select status::text from public.friendships where id = '55555555-5555-5555-5555-555555555513'),
  'pending', 'a Friend Request with nothing the other way is left alone');
select is((select count(*)::int from public.friendships where id::text like '55555555-%'), 4,
  'only the second row of each pair is gone');

select * from finish();
rollback;
