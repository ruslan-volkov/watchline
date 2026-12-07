-- Guests (GLOSSARY.md, ADR 0007): a Guest is a Supabase anonymous user. They hold the
-- `authenticated` role and their JWT carries "is_anonymous": true. They keep their own
-- list through the same functions as a User, and are refused everything else.
-- private.is_guest() tells them apart. Each area that refuses Guests adds its refusals
-- here, run as the Guest below.
-- Run with `supabase test db` (needs `supabase start`).
begin;
select plan(55);

-- Gaspard is a Guest, alice a User.
insert into auth.users (id, email, is_anonymous) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@test.local', false),
  ('00000000-0000-0000-0000-0000000000a9', null, true);
update public.profiles set timezone = 'Europe/Paris'
  where id in ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000a9');
select set_config('app.now', '2026-12-01 12:00:00+00', true);

-- Bureau 14: Ended, two Episodes, all Aired. Comète: a Movie.
set local role service_role;
create temporary table bureau on commit drop as
  select * from public.apply_media_snapshot($json${
    "tmdb_id": 200002, "media_type": "tv", "title": "Bureau 14",
    "poster_path": null, "backdrop_path": null, "release_date": "2025-01-10", "run": "ended",
    "seasons": [
      {"season_number": 1, "name": "Saison 1", "episodes": [
        {"episode_number": 1, "title": "Le premier jour", "air_date": "2025-01-10"},
        {"episode_number": 2, "title": "La dernière réunion", "air_date": "2025-01-17"}]}
    ]}$json$::jsonb);
create temporary table comete on commit drop as
  select * from public.apply_media_snapshot($json${
    "tmdb_id": 100002, "media_type": "movie", "title": "Comète",
    "poster_path": null, "backdrop_path": null, "release_date": "2026-01-01", "run": null
    }$json$::jsonb);
reset role;
grant select on bureau, comete to authenticated;

-- ============ is_guest() ============
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000a9","role":"authenticated","is_anonymous":true}', true);
set local role authenticated;
select is(private.is_guest(), true, 'is_guest() is true for an anonymous JWT');
reset role;

select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated","is_anonymous":false}', true);
set local role authenticated;
select is(private.is_guest(), false, 'is_guest() is false for a User''s JWT');
reset role;

select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
select is(private.is_guest(), false, 'is_guest() is false for a JWT without the claim');
reset role;

select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select throws_ok('select private.is_guest()', '42501', null, 'anon cannot call is_guest()');
reset role;

-- ============ The Guest keeps their own list ============
-- alice keeps a list too, so "their own" below is something RLS has to prove.
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated","is_anonymous":false}', true);
set local role authenticated;
select public.track_media((select id from comete), 'watching');
select public.mark_episodes((select id from bureau),
  '[{"season_number": 1, "episode_number": 1}, {"season_number": 1, "episode_number": 2}]');
reset role;

select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000a9","role":"authenticated","is_anonymous":true}', true);
set local role authenticated;

select is(
  (select public.track_media((select id from comete), 'plan_to_watch')->'entry'->>'status'),
  'plan_to_watch', 'a Guest Tracks a Movie');
select is(
  (select public.set_status((select id from comete), 'completed')->'entry'->>'status'),
  'completed', 'a Guest changes its Status');

select is(
  (select public.mark_episodes((select id from bureau),
    '[{"season_number": 1, "episode_number": 1}]')->'entry'->>'status'),
  'watching', 'a Guest Marks an Episode of an untracked Series, which tracks it as Watching');
select is(
  (select public.unmark_episodes((select id from bureau),
    '[{"season_number": 1, "episode_number": 1}]')->'entry'->>'status'),
  'watching', 'a Guest Unmarks that Episode');
select is(
  (select public.mark_episodes((select id from bureau),
    '[{"season_number": 1, "episode_number": 1}, {"season_number": 1, "episode_number": 2}]')
    ->'entry'->>'status'),
  'completed', 'a Guest Marks the last Episode with a Cascade, which Completes the Series');
select is(
  (select count(*)::int from public.episode_progress p
     join public.watch_entries e on e.id = p.entry_id
    where e.media_id = (select id from bureau)),
  2, 'the Cascade Marks both Episodes of the Guest''s Series');
select is(
  (select public.unmark_episodes((select id from bureau),
    '[{"season_number": 1, "episode_number": 1}, {"season_number": 1, "episode_number": 2}]')
    ->'entry'->>'status'),
  'watching', 'a Guest undoes the Cascade, which makes the Series Watching again');
select is(
  (select count(*)::int from public.episode_progress p
     join public.watch_entries e on e.id = p.entry_id
    where e.media_id = (select id from bureau)),
  0, 'undoing the Cascade Unmarks both Episodes');
select is(
  (select public.set_status((select id from bureau), 'completed')->'entry'->>'status'),
  'completed', 'a Guest sets a Series Completed');
select is(
  (select public.unmark_episodes((select id from bureau),
    '[{"season_number": 1, "episode_number": 2}]')->'entry'->>'status'),
  'watching', 'a Guest Unmarks an Episode, which makes the Series Watching again');

select lives_ok(
  $$ select public.update_entry(
       (select id from public.watch_entries where media_id = (select id from comete)),
       '{"rating": 4.5, "notes": "Revoir la fin", "snoozed": true}') $$,
  'a Guest rates and updates their entry');
select is(
  (select format('rating=%s snoozed=%s', rating, snoozed::text)
     from public.watch_entries where media_id = (select id from comete)),
  'rating=4.5 snoozed=true', 'the Guest reads their Rating and Paused back');
select is(
  (select n.notes from public.watch_entry_notes n
     join public.watch_entries e on e.id = n.entry_id
    where e.media_id = (select id from comete)),
  'Revoir la fin', 'the Guest reads their notes back');

select is(
  (select string_agg(m.title || ':' || e.status, ' ' order by m.title)
     from public.watch_entries e join public.media m on m.id = e.media_id),
  'Bureau 14:watching Comète:completed', 'the Guest reads their own Watch Entries');
select is(
  (select count(*)::int from public.episode_progress),
  1, 'the Guest reads their own Marks');

select lives_ok($$ select public.remove_entry((select id from comete)) $$,
  'a Guest removes an entry');
select is(
  (select count(*)::int from public.watch_entries where media_id = (select id from comete)),
  0, 'the removed entry is gone');
reset role;

-- ============ Recommendations and Nudges ============
-- A Guest has no Friends, so a Recommendation can only reach them through a row written
-- before they were refused (or by a bug elsewhere). The fixtures below give the Guest an
-- accepted friendship with alice and a Recommendation each way, so that every refusal
-- here comes from the Guest rule, not from the friendship check or a missing row.
insert into public.friendships (user_id, friend_id, status) values
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000a9', 'accepted');
insert into public.recommendations (sender_id, recipient_id, media_id) values
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000a9',
    (select id from bureau)),
  ('00000000-0000-0000-0000-0000000000a9', '00000000-0000-0000-0000-00000000000a',
    (select id from bureau));

select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000a9","role":"authenticated","is_anonymous":true}', true);
set local role authenticated;

select is((select count(*)::int from public.recommendations), 0,
  'a Guest reads no Recommendation, sent or received');
select is((select count(*)::int from public.recommendation_inbox), 0,
  'a Guest reads no inbox row');

select throws_ok(
  $$ insert into public.recommendations (sender_id, recipient_id, media_id) values
       ('00000000-0000-0000-0000-0000000000a9', '00000000-0000-0000-0000-00000000000a',
        (select id from comete)) $$,
  '42501', null, 'a Guest cannot send a Recommendation');
select throws_ok(
  $$ update public.recommendations set nudge_count = nudge_count + 1, last_nudged_at = now()
      where sender_id = '00000000-0000-0000-0000-0000000000a9' $$,
  '42501', null, 'a Guest cannot Nudge a Recommendation');
select throws_ok(
  $$ update public.recommendations set message = 'Alors ?'
      where sender_id = '00000000-0000-0000-0000-0000000000a9' $$,
  '42501', null, 'a Guest cannot rewrite a Recommendation''s message');

-- The recipient's own columns, which a User may update: a Guest's updates reach no row.
select is_empty(
  $$ update public.recommendations set added_at = now()
      where recipient_id = '00000000-0000-0000-0000-0000000000a9' returning id $$,
  'a Guest cannot mark a received Recommendation added');
select is_empty(
  $$ update public.recommendation_inbox set seen_at = now(), dismissed_at = now()
      where recipient_id = '00000000-0000-0000-0000-0000000000a9' returning recommendation_id $$,
  'a Guest cannot mark a received Recommendation seen or Not for Me');
reset role;

select ok(
  (select r.added_at is null and i.seen_at is null and i.dismissed_at is null
     from public.recommendations r
     join public.recommendation_inbox i on i.recommendation_id = r.id
    where r.recipient_id = '00000000-0000-0000-0000-0000000000a9'),
  'the Guest''s received Recommendation is unchanged');

-- ============ Profile, NAS and push ============
-- A Guest has no Profile settings, no NAS and no push. The sign-up trigger still gave
-- them a profile row, so a refused update below is one that had a row to reach.
select is(
  (select count(*)::int from public.profiles where id = '00000000-0000-0000-0000-0000000000a9'),
  1, 'the sign-up trigger still creates a Guest''s profile row');

select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000a9","role":"authenticated","is_anonymous":true}', true);
set local role authenticated;

select is_empty(
  $$ update public.profiles set username = 'gaspard'
      where id = '00000000-0000-0000-0000-0000000000a9' returning id $$,
  'a Guest cannot set a Username');
select is_empty(
  $$ update public.profiles set avatar_url = 'https://example.test/gaspard.jpg'
      where id = '00000000-0000-0000-0000-0000000000a9' returning id $$,
  'a Guest cannot set an Avatar on their profile');
select is_empty(
  $$ update public.profiles set digest_enabled = false, timezone = 'Asia/Tokyo'
      where id = '00000000-0000-0000-0000-0000000000a9' returning id $$,
  'a Guest cannot change their notification switches or time zone');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name, owner_id)
     values ('avatars', '00000000-0000-0000-0000-0000000000a9/avatar.jpg',
       '00000000-0000-0000-0000-0000000000a9') $$,
  '42501', null, 'a Guest cannot upload an Avatar');
select throws_ok(
  $$ insert into public.nas_webhook_tokens (user_id)
     values ('00000000-0000-0000-0000-0000000000a9') $$,
  '42501', null, 'a Guest cannot save NAS settings');
select throws_ok(
  $$ insert into public.push_tokens (user_id, token)
     values ('00000000-0000-0000-0000-0000000000a9', 'gaspard-phone') $$,
  '42501', null, 'a Guest cannot register a push token');
reset role;

-- The same upload from a User still goes through: the refusal is the Guest's alone.
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated","is_anonymous":false}', true);
set local role authenticated;
select lives_ok(
  $$ insert into storage.objects (bucket_id, name, owner_id)
     values ('avatars', '00000000-0000-0000-0000-00000000000a/avatar.jpg',
       '00000000-0000-0000-0000-00000000000a') $$,
  'a User still uploads an Avatar');
reset role;

select is(
  (select format('username=%s avatar=%s digest=%s tz=%s',
     coalesce(username, '-'), coalesce(avatar_url, '-'), digest_enabled, timezone)
     from public.profiles where id = '00000000-0000-0000-0000-0000000000a9'),
  'username=- avatar=- digest=t tz=Europe/Paris', 'the Guest''s profile is unchanged');

-- ============ A Guest is never a push recipient ============
-- Rows written as the owner, as if registered before the refusal: the Guest has a device
-- and every switch on, and their Digest hour is now. alice is due too, so an empty answer
-- can't come from the clock or the switches.
insert into public.push_tokens (user_id, token) values
  ('00000000-0000-0000-0000-00000000000a', 'alice-phone'),
  ('00000000-0000-0000-0000-0000000000a9', 'gaspard-tablet');
update public.profiles set digest_time = '13:00'
  where id in ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000a9');

set local role service_role;
select is(
  (select string_agg(k.kind || ':' || r.token, ' ' order by k.kind, r.token)
     from unnest(enum_range(null::public.notification_kind)) k(kind)
     cross join lateral public.push_recipients(
       array['00000000-0000-0000-0000-00000000000a',
             '00000000-0000-0000-0000-0000000000a9']::uuid[], k.kind) r),
  'digest:alice-phone friend_request:alice-phone recommendation:alice-phone download:alice-phone',
  'push_recipients never returns a Guest''s device, for any kind');
select is(
  array(select user_id from public.digest_due_users()
         where user_id in ('00000000-0000-0000-0000-00000000000a',
                           '00000000-0000-0000-0000-0000000000a9')),
  array['00000000-0000-0000-0000-00000000000a']::uuid[],
  'digest_due_users never returns a Guest');
reset role;

-- ============ Friends and Friend Requests ============
-- A Guest has no Friends. bob has a Friend Request pending to the Guest, and alice's
-- accepted friendship from above still stands, so every refusal below had a row to reach.
insert into auth.users (id, email, is_anonymous) values
  ('00000000-0000-0000-0000-00000000000b', 'bob@test.local', false),
  ('00000000-0000-0000-0000-00000000000c', 'carol@test.local', false);
insert into public.friendships (user_id, friend_id, status) values
  ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-0000000000a9', 'pending');

select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000a9","role":"authenticated","is_anonymous":true}', true);
set local role authenticated;

select is((select count(*)::int from public.friendships), 0,
  'a Guest reads no friendship, accepted or pending');
select throws_ok(
  $$ insert into public.friendships (user_id, friend_id)
     values ('00000000-0000-0000-0000-0000000000a9', '00000000-0000-0000-0000-00000000000c') $$,
  '42501', null, 'a Guest cannot send a Friend Request');
select is_empty(
  $$ update public.friendships set status = 'accepted'
      where user_id = '00000000-0000-0000-0000-00000000000b'
        and friend_id = '00000000-0000-0000-0000-0000000000a9' returning id $$,
  'a Guest cannot accept a Friend Request');
select is_empty(
  $$ delete from public.friendships
      where user_id = '00000000-0000-0000-0000-00000000000b'
        and friend_id = '00000000-0000-0000-0000-0000000000a9' returning id $$,
  'a Guest cannot decline a Friend Request');
reset role;

select is(
  (select string_agg(user_id::text || ':' || status, ' ' order by user_id)
     from public.friendships where '00000000-0000-0000-0000-0000000000a9' in (user_id, friend_id)),
  '00000000-0000-0000-0000-00000000000a:accepted 00000000-0000-0000-0000-00000000000b:pending',
  'the Guest''s friendships are unchanged');

-- ============ Activity ============
-- alice is the Guest's accepted Friend, with her Activity visible: were the Guest a User,
-- they would read her Watch Entries and Marks. Her Comète goes back to the Watchlist, so
-- her Timeline has an item a Guest could otherwise reach.
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated","is_anonymous":false}', true);
set local role authenticated;
select public.set_status((select id from comete), 'plan_to_watch');
select is(
  (select count(*)::int from public.timeline_items()), 1, 'alice has an item on her Timeline');
reset role;

create temporary table alice_entries on commit drop as
  select id from public.watch_entries where user_id = '00000000-0000-0000-0000-00000000000a';
grant select on alice_entries to authenticated;
select ok(
  (select activity_visible from public.profiles where id = '00000000-0000-0000-0000-00000000000a')
  and (select count(*) from public.episode_progress where entry_id in (select id from alice_entries)) = 2,
  'alice''s Activity is visible and she has Marks');

select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000a9","role":"authenticated","is_anonymous":true}', true);
set local role authenticated;

select is(
  (select count(*)::int from public.watch_entries
    where user_id <> '00000000-0000-0000-0000-0000000000a9'),
  0, 'a Guest reads no other user''s Watch Entries, a Friend''s visible ones included');
select is(
  (select count(*)::int from public.episode_progress
    where entry_id in (select id from alice_entries)),
  0, 'a Guest reads no other user''s episode progress');
select is(
  (select count(*)::int from private.timeline_items('00000000-0000-0000-0000-00000000000a')),
  0, 'a Guest reads no other user''s Timeline');
select is(
  (select string_agg(m.title || ':' || e.status, ' ')
     from public.watch_entries e join public.media m on m.id = e.media_id),
  'Bureau 14:watching', 'a Guest still reads their own Watch Entries');
select is(
  (select count(*)::int from public.episode_progress), 1, 'a Guest still reads their own Marks');
select is(
  (select array_agg(id) from public.profiles),
  array['00000000-0000-0000-0000-0000000000a9']::uuid[],
  'a Guest reads their own profile and no one else''s');
reset role;

-- ============ User Search ============
-- Usernames written as the owner: the Guest's as if set before the refusal, and carol's
-- close enough to it that a search for the Guest's finds someone.
update public.profiles set username = 'alice' where id = '00000000-0000-0000-0000-00000000000a';
update public.profiles set username = 'bob' where id = '00000000-0000-0000-0000-00000000000b';
update public.profiles set username = 'gaspard_c' where id = '00000000-0000-0000-0000-00000000000c';
update public.profiles set username = 'gaspard' where id = '00000000-0000-0000-0000-0000000000a9';

select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000a9","role":"authenticated","is_anonymous":true}', true);
set local role authenticated;
select is_empty($$ select * from public.search_profiles('') $$,
  'search_profiles returns nothing to a Guest');
reset role;

select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated","is_anonymous":false}', true);
set local role authenticated;
select is(
  array(select username from public.search_profiles('gaspard')),
  array['gaspard_c'],
  'a User''s search never returns a Guest');
reset role;

select * from finish();
rollback;
