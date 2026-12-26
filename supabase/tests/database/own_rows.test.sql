begin;
select plan(28);

insert into auth.users (id, email, is_anonymous) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@test.local', false),
  ('00000000-0000-0000-0000-00000000000b', 'bob@test.local', false),
  ('00000000-0000-0000-0000-00000000000c', 'carol@test.local', false);
insert into public.friendships (user_id, friend_id, status) values
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b', 'accepted'),
  ('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000a', 'pending');
insert into public.media (id, tmdb_id, media_type, title) values
  ('11111111-1111-1111-1111-111111111111', 1, 'tv', 'Test Show');
insert into public.watch_entries (id, user_id, media_id) values
  ('22222222-2222-2222-2222-22222222222a', '00000000-0000-0000-0000-00000000000a', '11111111-1111-1111-1111-111111111111'),
  ('22222222-2222-2222-2222-22222222222b', '00000000-0000-0000-0000-00000000000b', '11111111-1111-1111-1111-111111111111');
insert into public.watch_entry_notes (entry_id, notes) values
  ('22222222-2222-2222-2222-22222222222a', 'alice note'),
  ('22222222-2222-2222-2222-22222222222b', 'bob note');
insert into public.recommendations (id, sender_id, recipient_id, media_id) values
  ('33333333-3333-3333-3333-33333333333a', '00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000a', '11111111-1111-1111-1111-111111111111'),
  ('33333333-3333-3333-3333-33333333333b', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b', '11111111-1111-1111-1111-111111111111');
insert into public.nas_settings (user_id, service, url) values
  ('00000000-0000-0000-0000-00000000000a', 'radarr', 'http://alice.example'),
  ('00000000-0000-0000-0000-00000000000b', 'radarr', 'http://bob.example');
insert into public.push_tokens (user_id, token) values
  ('00000000-0000-0000-0000-00000000000a', 'alice-phone'),
  ('00000000-0000-0000-0000-00000000000b', 'bob-phone');
insert into storage.buckets (id, name, public) values ('not-avatars', 'not-avatars', false);
insert into storage.objects (bucket_id, name) values
  ('avatars', '00000000-0000-0000-0000-00000000000a/avatar.jpg'),
  ('avatars', '00000000-0000-0000-0000-00000000000b/avatar.jpg'),
  ('not-avatars', '00000000-0000-0000-0000-00000000000a/file.jpg');

select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated","is_anonymous":false}', true);
set local role authenticated;

select lives_ok($$ update public.profiles set language = 'fr' $$,
  'alice updates every profile she can');
select lives_ok($$ update public.watch_entry_notes set notes = 'changed by alice' $$,
  'alice updates all the notes she can');
select lives_ok($$ update public.recommendation_inbox set dismissed_at = now() $$,
  'alice dismisses every Recommendation she can');
select lives_ok($$ update public.nas_settings set url = 'http://changed.example' $$,
  'alice updates all the NAS settings she can');
select lives_ok($$ update storage.objects set metadata = '{"changed": true}' $$,
  'alice updates every stored file she can');
reset role;

select results_eq(
  $$ select id, language::text from public.profiles
      where id in ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b') order by id $$,
  $$ values ('00000000-0000-0000-0000-00000000000a'::uuid, 'fr'),
            ('00000000-0000-0000-0000-00000000000b'::uuid, 'en') $$,
  'only her own profile changed');
select results_eq(
  $$ select notes from public.watch_entry_notes
      where entry_id::text like '22222222-2222-2222-2222-22222222222_' order by entry_id $$,
  $$ values ('changed by alice'), ('bob note') $$,
  'only her own notes changed');
select results_eq(
  $$ select dismissed_at is not null from public.recommendation_inbox
      where recommendation_id::text like '33333333-3333-3333-3333-33333333333_' order by recommendation_id $$,
  $$ values (true), (false) $$,
  'only the Recommendation she received is dismissed');
select results_eq(
  $$ select url from public.nas_settings
      where user_id in ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b') order by user_id $$,
  $$ values ('http://changed.example'), ('http://bob.example') $$,
  'only her own NAS settings changed');
select results_eq(
  $$ select bucket_id || '/' || name from storage.objects where metadata = '{"changed": true}' $$,
  $$ values ('avatars/00000000-0000-0000-0000-00000000000a/avatar.jpg') $$,
  'only her own Avatar changed');

set local role authenticated;
select results_eq(
  $$ select name from storage.objects order by name $$,
  $$ values ('00000000-0000-0000-0000-00000000000a/avatar.jpg'),
            ('00000000-0000-0000-0000-00000000000b/avatar.jpg') $$,
  'alice reads every Avatar and no file from another bucket');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name)
     values ('avatars', '00000000-0000-0000-0000-00000000000b/second.jpg') $$,
  '42501', null, 'alice cannot upload an Avatar for bob');
select throws_ok(
  $$ insert into public.push_tokens (user_id, token)
     values ('00000000-0000-0000-0000-00000000000b', 'alice-tablet') $$,
  '42501', null, 'alice cannot register a device for bob');

select lives_ok($$ delete from public.nas_settings $$,
  'alice deletes all the NAS settings she can');
select lives_ok($$ delete from public.push_tokens $$,
  'alice deletes every push token she can');
set local storage.allow_delete_query = 'true';
select lives_ok($$ delete from storage.objects $$,
  'alice deletes every stored file she can');
reset storage.allow_delete_query;
reset role;

select results_eq(
  $$ select user_id from public.nas_settings
      where user_id in ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b') $$,
  $$ values ('00000000-0000-0000-0000-00000000000b'::uuid) $$,
  'only her own NAS settings are gone');
select results_eq(
  $$ select token from public.push_tokens where token in ('alice-phone', 'bob-phone') $$,
  $$ values ('bob-phone') $$,
  'only her own push token is gone');
select results_eq(
  $$ select bucket_id || '/' || name from storage.objects
      where name like '00000000-0000-0000-0000-00000000000_/%' order by 1 $$,
  $$ values ('avatars/00000000-0000-0000-0000-00000000000b/avatar.jpg'),
            ('not-avatars/00000000-0000-0000-0000-00000000000a/file.jpg') $$,
  'only her own Avatar is gone');

select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated","is_anonymous":false}', true);
set local role authenticated;
select results_eq(
  $$ select user_id, friend_id from public.friendships $$,
  $$ values ('00000000-0000-0000-0000-00000000000a'::uuid, '00000000-0000-0000-0000-00000000000b'::uuid) $$,
  'bob does not see the Friend Request between carol and alice');
select lives_ok($$ delete from public.friendships $$,
  'bob deletes every friendship he can');
reset role;
select results_eq(
  $$ select user_id from public.friendships where friend_id = '00000000-0000-0000-0000-00000000000a' $$,
  $$ values ('00000000-0000-0000-0000-00000000000c'::uuid) $$,
  'the Friend Request between carol and alice is still there');
select is_empty(
  $$ select 1 from public.friendships where friend_id = '00000000-0000-0000-0000-00000000000b' $$,
  'bob''s own friendship is gone');

select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated","is_anonymous":false}', true);
set local role authenticated;
select lives_ok($$ delete from public.friendships $$,
  'carol withdraws the Friend Request she sent');
reset role;
select is_empty(
  $$ select 1 from public.friendships where user_id = '00000000-0000-0000-0000-00000000000c' $$,
  'the Friend Request she sent is gone');

delete from public.profiles
 where id in ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b');
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated","is_anonymous":false}', true);
set local role authenticated;
select throws_ok(
  $$ insert into public.profiles (id) values ('00000000-0000-0000-0000-00000000000b') $$,
  '42501', null, 'alice cannot create a profile for bob');
select lives_ok(
  $$ insert into public.profiles (id) values ('00000000-0000-0000-0000-00000000000a') $$,
  'alice creates her own missing profile');
reset role;
select is(
  (select count(*)::int from public.profiles where id = '00000000-0000-0000-0000-00000000000a'),
  1, 'alice has a profile again');

select * from finish();
rollback;
