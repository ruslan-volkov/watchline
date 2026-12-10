-- NAS settings (GLOSSARY.md: NAS, docs/adr/0001): each service's address, Quality Profile
-- and default folder follow the User to every device. A User reads and writes only their own;
-- the API key is never stored here. That a Guest has no NAS is in guests_profile.test.sql.
-- Run with `supabase test db` (needs `supabase start`).
begin;
select plan(14);

-- alice and bob are Users.
insert into auth.users (id, email, is_anonymous) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@test.local', false),
  ('00000000-0000-0000-0000-00000000000b', 'bob@test.local', false);

-- ============ alice ============
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated","is_anonymous":false}', true);
set local role authenticated;

select lives_ok(
  $$ insert into public.nas_settings (user_id, service, url, quality_profile_id, root_folder_path)
     values ('00000000-0000-0000-0000-00000000000a', 'radarr', 'http://192.168.1.20:7878', 4,
       '/data/media/movies') $$,
  'a User saves their Radarr settings');
select lives_ok(
  $$ update public.nas_settings set quality_profile_id = 6
      where user_id = '00000000-0000-0000-0000-00000000000a' and service = 'radarr' $$,
  'a User changes their Quality Profile');
-- What the client sends (settingsApi.ts): PostgREST's upsert sets every column it is given.
select lives_ok(
  $$ insert into public.nas_settings (user_id, service, url, quality_profile_id, root_folder_path)
     values ('00000000-0000-0000-0000-00000000000a', 'radarr', 'http://192.168.1.20:7878', 6,
       '/data/media/movies')
     on conflict (user_id, service) do update set
       user_id = excluded.user_id, service = excluded.service, url = excluded.url,
       quality_profile_id = excluded.quality_profile_id,
       root_folder_path = excluded.root_folder_path $$,
  'a User saves their settings again, as the app does');
select throws_ok(
  $$ update public.nas_settings set user_id = '00000000-0000-0000-0000-00000000000b'
      where user_id = '00000000-0000-0000-0000-00000000000a' and service = 'radarr' $$,
  '42501', null, 'a User cannot hand their settings to another User');
select is(
  (select format('%s %s %s', url, quality_profile_id, root_folder_path) from public.nas_settings
    where user_id = '00000000-0000-0000-0000-00000000000a' and service = 'radarr'),
  'http://192.168.1.20:7878 6 /data/media/movies', 'a User reads their own settings back');
select throws_ok(
  $$ insert into public.nas_settings (user_id, service, url)
     values ('00000000-0000-0000-0000-00000000000b', 'radarr', 'http://evil.example') $$,
  '42501', null, 'a User cannot save settings for another User');
select is_empty(
  $$ select 1 from pg_catalog.pg_attribute
      where attrelid = 'public.nas_settings'::regclass and attname ilike '%key%' $$,
  'the table has no column for an API key');
reset role;

-- bob's settings, written as the owner.
insert into public.nas_settings (user_id, service, url) values
  ('00000000-0000-0000-0000-00000000000b', 'sonarr', 'http://bob.example:8989');

-- ============ alice, looking at bob ============
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated","is_anonymous":false}', true);
set local role authenticated;

select is_empty(
  $$ select 1 from public.nas_settings where user_id = '00000000-0000-0000-0000-00000000000b' $$,
  'a User cannot read another User''s NAS settings');
select is_empty(
  $$ update public.nas_settings set url = 'http://evil.example'
      where user_id = '00000000-0000-0000-0000-00000000000b' returning 1 $$,
  'a User cannot change another User''s NAS settings');
select is_empty(
  $$ delete from public.nas_settings
      where user_id = '00000000-0000-0000-0000-00000000000b' returning 1 $$,
  'a User cannot delete another User''s NAS settings');
select lives_ok(
  $$ delete from public.nas_settings
      where user_id = '00000000-0000-0000-0000-00000000000a' and service = 'radarr' $$,
  'a User deletes their own settings');
reset role;

select is(
  (select count(*)::int from public.nas_settings),
  1, 'only alice''s own row was deleted');

-- ============ anon ============
select ok(
  not has_table_privilege('anon', 'public.nas_settings', 'select'),
  'anon cannot read NAS settings');

-- ============ Delete Account ============
delete from auth.users where id = '00000000-0000-0000-0000-00000000000b';
select is(
  (select count(*)::int from public.nas_settings),
  0, 'deleting a User erases their NAS settings');

select * from finish();
rollback;
