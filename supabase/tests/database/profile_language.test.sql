-- A User's Language (GLOSSARY.md) on their profile: what a new User starts with, what
-- existing rows got, and who may change it. The Guest's side is in guests_profile.test.sql.
-- Run with `supabase test db` (needs `supabase start`).
begin;
select plan(10);

-- ============ A new User's Language, from the sign-up metadata ============
-- The app sends the Language it derived from the device as `language`. Anything else,
-- or nothing, starts the User in English.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@test.local', '{"language":"fr"}'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@test.local', '{"language":"en"}'),
  ('00000000-0000-0000-0000-00000000000c', 'carol@test.local', null),
  ('00000000-0000-0000-0000-00000000000d', 'dave@test.local', '{"language":"de"}'),
  ('00000000-0000-0000-0000-00000000000e', 'erin@test.local', '{"language":"FR"}'),
  ('00000000-0000-0000-0000-00000000000f', 'fred@test.local', '{"language":["fr"]}');

create function pg_temp.language_of(user_id uuid) returns text language sql as $$
  select language::text from public.profiles where id = user_id
$$;

select is(pg_temp.language_of('00000000-0000-0000-0000-00000000000a'), 'fr',
  'a User who signs up in French starts in French');
select is(pg_temp.language_of('00000000-0000-0000-0000-00000000000b'), 'en',
  'a User who signs up in English starts in English');
select is(pg_temp.language_of('00000000-0000-0000-0000-00000000000c'), 'en',
  'a User whose sign-up sends no Language starts in English');
select is(
  (select array_agg(pg_temp.language_of(id) order by id) from auth.users
    where id in ('00000000-0000-0000-0000-00000000000d', '00000000-0000-0000-0000-00000000000e',
                 '00000000-0000-0000-0000-00000000000f')),
  array['en', 'en', 'en'],
  'a User whose sign-up sends a Language Watchline doesn''t speak starts in English');

-- ============ Who may change it ============
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated","is_anonymous":false}', true);
set local role authenticated;

select results_eq(
  $$ update public.profiles set language = 'en'
      where id = '00000000-0000-0000-0000-00000000000a' returning language::text $$,
  $$ values ('en') $$,
  'a User changes their own Language');
select is_empty(
  $$ update public.profiles set language = 'fr'
      where id = '00000000-0000-0000-0000-00000000000b' returning id $$,
  'a User cannot change someone else''s Language');
select throws_ok(
  $$ update public.profiles set language = 'de'
      where id = '00000000-0000-0000-0000-00000000000a' $$,
  '22P02', null, 'a Language Watchline doesn''t speak is refused');
reset role;

select is(pg_temp.language_of('00000000-0000-0000-0000-00000000000b'), 'en',
  'the other User''s Language is unchanged');

-- ============ Profiles that existed before the column ============
-- Replay the migration over a profile written without a Language: every User signed up
-- so far has read Watchline in French, whatever their metadata says.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000010', 'gina@test.local', '{"language":"en"}');
alter table public.profiles drop column language;
drop type public.app_language;

do $$
declare s text;
begin
  for s in
    select unnest(statements) from supabase_migrations.schema_migrations
     where name = 'profile_language'
  loop
    execute s;
  end loop;
end;
$$;

select is(pg_temp.language_of('00000000-0000-0000-0000-000000000010'), 'fr',
  'a User who signed up before Languages reads Watchline in French');
select col_not_null('public', 'profiles', 'language', 'every profile has a Language');

select * from finish();
rollback;
