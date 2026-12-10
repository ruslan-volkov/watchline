-- Guests (GLOSSARY.md, ADR 0007), their Profile, NAS and push: guests.test.sql explains
-- the Guest and the JWT these tests run as. A Guest has no Profile settings, no NAS and no
-- push, and is never a push recipient.
-- Run with `supabase test db` (needs `supabase start`).
begin;
select plan(16);

-- Gaspard is a Guest, alice a User.
insert into auth.users (id, email, is_anonymous) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@test.local', false),
  ('00000000-0000-0000-0000-0000000000a9', null, true);
update public.profiles set timezone = 'Europe/Paris'
  where id in ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000a9');
select set_config('app.now', '2026-12-01 12:00:00+00', true);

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
select is_empty(
  $$ update public.profiles set language = 'fr'
      where id = '00000000-0000-0000-0000-0000000000a9' returning id $$,
  'a Guest cannot change their Language');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name, owner_id)
     values ('avatars', '00000000-0000-0000-0000-0000000000a9/avatar.jpg',
       '00000000-0000-0000-0000-0000000000a9') $$,
  '42501', null, 'a Guest cannot upload an Avatar');
select throws_ok(
  $$ insert into public.nas_webhook_tokens (user_id)
     values ('00000000-0000-0000-0000-0000000000a9') $$,
  '42501', null, 'a Guest cannot save a NAS webhook token');
select throws_ok(
  $$ insert into public.nas_settings (user_id, service, url)
     values ('00000000-0000-0000-0000-0000000000a9', 'radarr', 'http://192.168.1.20:7878') $$,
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
  (select format('username=%s avatar=%s digest=%s tz=%s language=%s',
     coalesce(username, '-'), coalesce(avatar_url, '-'), digest_enabled, timezone, language)
     from public.profiles where id = '00000000-0000-0000-0000-0000000000a9'),
  'username=- avatar=- digest=t tz=Europe/Paris language=en', 'the Guest''s profile is unchanged');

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

-- ============ Each refusal holds on its own ============
-- The trigger has already written the Guest's profile, so an insert collides before the
-- policy is reached: with their row gone, the refusal is tested alone. Avatars already
-- uploaded, as if before the refusal, test the update and delete policies.
delete from public.profiles where id = '00000000-0000-0000-0000-0000000000a9';
insert into storage.objects (bucket_id, name, owner_id)
  values ('avatars', '00000000-0000-0000-0000-0000000000a9/avatar.jpg',
    '00000000-0000-0000-0000-0000000000a9');

select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000a9","role":"authenticated","is_anonymous":true}', true);
set local role authenticated;
select throws_ok(
  $$ insert into public.profiles (id) values ('00000000-0000-0000-0000-0000000000a9') $$,
  '42501', null, 'a Guest without a profile row cannot create one');
select is_empty(
  $$ update storage.objects set metadata = '{"size": 1}'
      where name = '00000000-0000-0000-0000-0000000000a9/avatar.jpg' returning id $$,
  'a Guest cannot replace their Avatar');
-- The Storage API sets this before a delete; without it storage refuses every direct one.
set local storage.allow_delete_query = 'true';
select is_empty(
  $$ delete from storage.objects
      where name = '00000000-0000-0000-0000-0000000000a9/avatar.jpg' returning id $$,
  'a Guest cannot delete their Avatar');
reset storage.allow_delete_query;
reset role;

select * from finish();
rollback;
