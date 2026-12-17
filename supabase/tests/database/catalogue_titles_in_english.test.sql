begin;
select plan(16);

insert into auth.users (id, email, is_anonymous) values
  ('00000000-0000-0000-0000-0000000005a1', 'alice@test.local', false),
  ('00000000-0000-0000-0000-0000000005b1', 'bob@test.local', false),
  ('00000000-0000-0000-0000-0000000005c1', 'carol@test.local', false);
update public.profiles set timezone = 'Europe/Paris'
  where id in ('00000000-0000-0000-0000-0000000005a1', '00000000-0000-0000-0000-0000000005b1');

select set_config('app.now', '2026-12-01 10:00:00+00', true);

select public.apply_media_snapshot($json${
  "tmdb_id": 500001, "media_type": "tv", "title": "Le Bureau", "title_en": "The Office",
  "poster_path": null, "backdrop_path": null, "release_date": "2026-11-01", "run": "running",
  "seasons": [{"season_number": 1, "name": "Saison 1", "name_en": "Season 1", "episodes": [
    {"episode_number": 1, "title": "La relève", "title_en": "The Handover", "air_date": "2026-11-01"},
    {"episode_number": 2, "title": "Salle 12", "title_en": "Room 12", "air_date": "2026-12-08"}]}]
}$json$::jsonb);
select public.apply_media_snapshot($json${
  "tmdb_id": 500002, "media_type": "movie", "title": "Comète", "title_en": "Comet",
  "poster_path": null, "backdrop_path": null, "release_date": "2026-12-10", "run": null
}$json$::jsonb);
select public.apply_media_snapshot($json${
  "tmdb_id": 500003, "media_type": "movie", "title": "Sans traduction",
  "poster_path": null, "backdrop_path": null, "release_date": "2026-12-01", "run": null
}$json$::jsonb);

insert into public.watch_entries (user_id, media_id, status, last_activity_at)
select '00000000-0000-0000-0000-0000000005a1', m.id,
       case m.media_type when 'tv' then 'watching' else 'plan_to_watch' end::public.watch_status,
       '2026-11-20'
  from public.media m where m.tmdb_id in (500001, 500002, 500003);
insert into public.episode_progress (entry_id, season_number, episode_number, watched_at)
select e.id, 1, 1, '2026-11-20'
  from public.watch_entries e join public.media m on m.id = e.media_id
 where m.tmdb_id = 500001;

insert into public.friendships (user_id, friend_id, status) values
  ('00000000-0000-0000-0000-0000000005a1', '00000000-0000-0000-0000-0000000005b1', 'accepted');

select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000005a1","role":"authenticated","is_anonymous":false}', true);
set local role authenticated;

select results_eq(
  $$ select tmdb_id, title, title_en, episode_title, episode_title_en
       from public.timeline_items() order by tmdb_id $$,
  $$ values (500001, 'Le Bureau', 'The Office', 'Salle 12', 'Room 12'),
            (500002, 'Comète', 'Comet', null::text, null::text),
            (500003, 'Sans traduction', null::text, null::text, null::text) $$,
  'the Timeline returns the English title and Episode title beside the French ones');
select results_eq(
  $$ select kind::text, date, season_number, episode_number
       from public.timeline_items() order by tmdb_id $$,
  $$ values ('episode', '2026-12-08'::date, 1, 2),
            ('release', '2026-12-10'::date, null::integer, null::integer),
            ('release', '2026-12-01'::date, null::integer, null::integer) $$,
  'the Timeline''s existing columns keep their meaning');
reset role;

select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000005b1","role":"authenticated","is_anonymous":false}', true);
set local role authenticated;
select is((select count(*)::integer from public.timeline_items()), 0,
  'a Friend reads only their own Timeline, not Alice''s');
select results_eq(
  $$ select user_id, tmdb_id, title, title_en from public.friends_watching() $$,
  $$ values ('00000000-0000-0000-0000-0000000005a1'::uuid, 500001, 'Le Bureau', 'The Office') $$,
  'the Friends'' latest Watching title comes with its English title');
reset role;

select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000005c1","role":"authenticated","is_anonymous":false}', true);
set local role authenticated;
select is((select count(*)::integer from public.friends_watching()), 0,
  'a stranger reads no one''s Watching title');
reset role;

select results_eq(
  $$ select tmdb_id, title, episode_title from public.digest_items(
       array['00000000-0000-0000-0000-0000000005a1'::uuid]) $$,
  $$ values (500003, 'Sans traduction', null::text) $$,
  'the Digest items still read the Timeline''s rules, dated today');

select ok(not has_function_privilege('anon', 'public.timeline_items()', 'EXECUTE'),
  'anon cannot call timeline_items');
select ok(has_function_privilege('authenticated', 'public.timeline_items()', 'EXECUTE'),
  'a signed-in user can call timeline_items');
select ok(not has_function_privilege('anon', 'private.timeline_items(uuid)', 'EXECUTE'),
  'anon cannot call the Timeline''s rules');
select ok(has_function_privilege('authenticated', 'private.timeline_items(uuid)', 'EXECUTE'),
  'a signed-in user runs the Timeline''s rules through timeline_items');
select ok(has_function_privilege('service_role', 'private.timeline_items(uuid)', 'EXECUTE'),
  'the Digest runs the Timeline''s rules as service_role');
select ok(not has_function_privilege('anon', 'public.friends_watching()', 'EXECUTE'),
  'anon cannot call friends_watching');
select ok(has_function_privilege('authenticated', 'public.friends_watching()', 'EXECUTE'),
  'a signed-in user can call friends_watching');
select ok(not (select prosecdef from pg_proc where oid = 'public.timeline_items()'::regprocedure),
  'timeline_items runs as its caller');
select ok(not (select prosecdef from pg_proc where oid = 'private.timeline_items(uuid)'::regprocedure),
  'the Timeline''s rules run as their caller');
select ok(not (select prosecdef from pg_proc where oid = 'public.friends_watching()'::regprocedure),
  'friends_watching runs as its caller');

select * from finish();
rollback;
