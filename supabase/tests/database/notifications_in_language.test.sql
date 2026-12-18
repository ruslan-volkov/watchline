begin;
select plan(14);

insert into auth.users (id, email, is_anonymous) values
  ('00000000-0000-0000-0000-0000000006a1', 'alice@test.local', false),
  ('00000000-0000-0000-0000-0000000006b1', 'bob@test.local', false),
  ('00000000-0000-0000-0000-0000000006c1', 'carol@test.local', false);
update public.profiles set timezone = 'Europe/Paris', language = 'fr'
  where id = '00000000-0000-0000-0000-0000000006a1';
update public.profiles set timezone = 'Europe/Paris', language = 'en'
  where id = '00000000-0000-0000-0000-0000000006b1';
update public.profiles set recommendations_enabled = false
  where id = '00000000-0000-0000-0000-0000000006c1';

insert into public.push_tokens (user_id, token) values
  ('00000000-0000-0000-0000-0000000006a1', 'alice-phone'),
  ('00000000-0000-0000-0000-0000000006b1', 'bob-phone'),
  ('00000000-0000-0000-0000-0000000006c1', 'carol-phone');

select set_config('app.now', '2026-12-01 10:00:00+00', true);

select public.apply_media_snapshot($json${
  "tmdb_id": 600001, "media_type": "tv", "title": "Le Bureau", "title_en": "The Office",
  "poster_path": null, "backdrop_path": null, "release_date": "2026-11-01", "run": "running",
  "seasons": [{"season_number": 1, "name": "Saison 1", "name_en": "Season 1", "episodes": [
    {"episode_number": 1, "title": "La relève", "title_en": "The Handover", "air_date": "2026-11-01"},
    {"episode_number": 2, "title": "Salle 12", "title_en": "Room 12", "air_date": "2026-12-01"}]}]
}$json$::jsonb);
select public.apply_media_snapshot($json${
  "tmdb_id": 600002, "media_type": "movie", "title": "Comète", "title_en": "Comet",
  "poster_path": null, "backdrop_path": null, "release_date": "2026-12-01", "run": null
}$json$::jsonb);
select public.apply_media_snapshot($json${
  "tmdb_id": 600003, "media_type": "movie", "title": "Sans traduction",
  "poster_path": null, "backdrop_path": null, "release_date": "2026-12-01", "run": null
}$json$::jsonb);

insert into public.watch_entries (user_id, media_id, status)
select '00000000-0000-0000-0000-0000000006a1', m.id,
       case m.media_type when 'tv' then 'watching' else 'plan_to_watch' end::public.watch_status
  from public.media m where m.tmdb_id in (600001, 600002, 600003);
insert into public.episode_progress (entry_id, season_number, episode_number, watched_at)
select e.id, 1, 1, '2026-11-20'
  from public.watch_entries e join public.media m on m.id = e.media_id
 where m.tmdb_id = 600001;

create temporary table everyone (ids uuid[]) on commit drop;
insert into everyone values (array[
  '00000000-0000-0000-0000-0000000006a1', '00000000-0000-0000-0000-0000000006b1',
  '00000000-0000-0000-0000-0000000006c1']::uuid[]);
grant select on everyone to service_role;

set local role service_role;

select results_eq(
  $$ select user_id, token, language::text
       from public.push_recipients((select ids from everyone), 'recommendation') order by token $$,
  $$ values ('00000000-0000-0000-0000-0000000006a1'::uuid, 'alice-phone', 'fr'),
            ('00000000-0000-0000-0000-0000000006b1'::uuid, 'bob-phone', 'en') $$,
  'push_recipients returns each recipient''s Language, still only when their switch is on');

select results_eq(
  $$ select tmdb_id, kind::text, title, title_en, episode_title, episode_title_en
       from public.digest_items(array['00000000-0000-0000-0000-0000000006a1'::uuid])
      order by tmdb_id $$,
  $$ values (600001, 'episode', 'Le Bureau', 'The Office', 'Salle 12', 'Room 12'),
            (600002, 'release', 'Comète', 'Comet', null::text, null::text),
            (600003, 'release', 'Sans traduction', null::text, null::text, null::text) $$,
  'the Digest items return the English title and Episode title beside the French ones');
select is(
  (select count(*)::integer
     from public.digest_items(array['00000000-0000-0000-0000-0000000006b1'::uuid])), 0,
  'the Digest items still read only the given user''s titles of today');
reset role;

select ok(not has_function_privilege('anon',
  'public.push_recipients(uuid[], public.notification_kind)', 'EXECUTE'),
  'anon cannot call push_recipients');
select ok(not has_function_privilege('authenticated',
  'public.push_recipients(uuid[], public.notification_kind)', 'EXECUTE'),
  'a signed-in user cannot call push_recipients');
select ok(has_function_privilege('service_role',
  'public.push_recipients(uuid[], public.notification_kind)', 'EXECUTE'),
  'the Edge Functions call push_recipients as service_role');
select ok((select prosecdef from pg_proc
            where oid = 'public.push_recipients(uuid[], public.notification_kind)'::regprocedure),
  'push_recipients still runs as its owner, as in 0022');
select ok(not has_function_privilege('anon', 'public.digest_items(uuid[])', 'EXECUTE'),
  'anon cannot call digest_items');
select ok(not has_function_privilege('authenticated', 'public.digest_items(uuid[])', 'EXECUTE'),
  'a signed-in user cannot call digest_items');
select ok(has_function_privilege('service_role', 'public.digest_items(uuid[])', 'EXECUTE'),
  'the Daily Digest calls digest_items as service_role');
select ok(not (select prosecdef from pg_proc
                where oid = 'public.digest_items(uuid[])'::regprocedure),
  'digest_items runs as its caller');

update auth.users set is_anonymous = true where id = '00000000-0000-0000-0000-0000000006b1';
set local role service_role;
select is(
  array(select token from public.push_recipients((select ids from everyone), 'digest') order by token),
  array['alice-phone', 'carol-phone'],
  'push_recipients still leaves Guests out');
reset role;

select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000006a1","role":"authenticated","is_anonymous":false}', true);
set local role authenticated;
select throws_ok(
  $$ select * from public.push_recipients(array['00000000-0000-0000-0000-0000000006a1']::uuid[], 'digest') $$,
  '42501', null, 'a signed-in user is refused push_recipients');
select throws_ok(
  $$ select * from public.digest_items(array['00000000-0000-0000-0000-0000000006a1'::uuid]) $$,
  '42501', null, 'a signed-in user is refused digest_items, even for themselves');
reset role;

select * from finish();
rollback;
