-- The Catalogue copy in French and English (ADR 0012, 0045): apply_media_snapshot stores
-- the English beside the French for a Movie and for a Series with its Seasons and
-- Episodes, the French columns every reader has always read still hold the French, and a
-- copy written before 0045 is marked never synced so the next sync fills its English.
-- The snapshots are shaped as sync-media's snapshotJson writes them.
-- Run with `supabase test db` (needs `supabase start`).
begin;
select plan(15);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@test.local');

-- ============ A Movie ============
set local role service_role;
create temporary table dune on commit drop as
  select * from public.apply_media_snapshot($json${
    "tmdb_id": 693134, "media_type": "movie",
    "title": "Dune : Deuxième partie", "title_en": "Dune: Part Two",
    "original_title": "Dune: Part Two",
    "overview": "Le voyage mythique de Paul Atréides.",
    "overview_en": "The mythic journey of Paul Atreides.",
    "poster_path": null, "backdrop_path": null, "release_date": "2024-02-27", "run": null
  }$json$::jsonb);
reset role;

select is(
  (select row(title, title_en, original_title)::text from public.media
    where id = (select id from dune)),
  row('Dune : Deuxième partie', 'Dune: Part Two', 'Dune: Part Two')::text,
  'a Movie keeps its title in French, in English and in its own language');
select is(
  (select row(overview, overview_en)::text from public.media where id = (select id from dune)),
  row('Le voyage mythique de Paul Atréides.', 'The mythic journey of Paul Atreides.')::text,
  'a Movie keeps its overview in French and in English');

set local role service_role;
select public.apply_media_snapshot($json${
  "tmdb_id": 693134, "media_type": "movie",
  "title": "Dune : Deuxième partie", "title_en": "Dune: Part Two",
  "original_title": "Dune: Part Two", "overview": null, "overview_en": null,
  "poster_path": null, "backdrop_path": null, "release_date": "2024-02-27", "run": null
}$json$::jsonb);
reset role;
select is(
  (select row(overview, overview_en)::text from public.media where id = (select id from dune)),
  row(null::text, null::text)::text,
  'a later snapshot replaces the overview in both Languages, including one that went away');

-- ============ A Series with its Seasons and Episodes ============
set local role service_role;
create temporary table bb on commit drop as
  select * from public.apply_media_snapshot($json${
    "tmdb_id": 1396, "media_type": "tv",
    "title": "Breaking Bad", "title_en": "Breaking Bad", "original_title": "Breaking Bad",
    "overview": "Un professeur de chimie atteint d’un cancer.",
    "overview_en": "A chemistry teacher diagnosed with cancer.",
    "poster_path": null, "backdrop_path": null, "release_date": "2008-01-20", "run": "ended",
    "seasons": [
      {"season_number": 0, "name": "Épisodes spéciaux", "name_en": "Specials", "episodes": [
        {"episode_number": 1, "title": "Le bon flic / Le mauvais flic",
         "title_en": "Good Cop Bad Cop", "air_date": "2009-02-17"}]},
      {"season_number": 1, "name": "Saison 1", "name_en": "Season 1", "episodes": [
        {"episode_number": 1, "title": "Chute libre", "title_en": "Pilot",
         "air_date": "2008-01-20"},
        {"episode_number": 2, "title": "Le Choix", "title_en": "Cat's in the Bag...",
         "air_date": "2008-01-27"}]}
    ]}$json$::jsonb);
reset role;

select is(
  (select row(title, title_en, original_title, overview_en)::text from public.media
    where id = (select id from bb)),
  row('Breaking Bad', 'Breaking Bad', 'Breaking Bad',
      'A chemistry teacher diagnosed with cancer.')::text,
  'a Series keeps its title and overview in both Languages');
select is(
  (select array_agg(row(season_number, name, name_en)::text order by season_number)
     from public.seasons where media_id = (select id from bb)),
  array[row(0, 'Épisodes spéciaux', 'Specials')::text, row(1, 'Saison 1', 'Season 1')::text],
  'each Season keeps its name in French and in English');
select is(
  (select array_agg(row(season_number, episode_number, title, title_en)::text
                    order by season_number, episode_number)
     from public.episodes where media_id = (select id from bb)),
  array[row(0, 1, 'Le bon flic / Le mauvais flic', 'Good Cop Bad Cop')::text,
        row(1, 1, 'Chute libre', 'Pilot')::text,
        row(1, 2, 'Le Choix', 'Cat''s in the Bag...')::text],
  'each Episode keeps its title in French and in English, Specials included');

-- ============ Existing readers still read French ============
insert into public.watch_entries (user_id, media_id, status, started_at)
  values ('00000000-0000-0000-0000-00000000000a', (select id from bb), 'watching',
          '2008-01-20');
insert into public.episode_progress (entry_id, season_number, episode_number)
  select id, 1, 1 from public.watch_entries where media_id = (select id from bb);

select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
select is(
  (select m.title from public.watch_entries w join public.media m on m.id = w.media_id
    where w.media_id = (select id from public.media where tmdb_id = 1396)),
  'Breaking Bad', 'a signed-in user reads the copy, the English columns included');
select is(
  (select title_en from public.episodes
    where media_id = (select id from public.media where tmdb_id = 1396) and season_number = 1 and episode_number = 2),
  'Cat''s in the Bag...', 'a signed-in user reads an Episode''s English title');
select is(
  (select row(t.title, t.episode_title)::text from public.timeline_items() t
    where t.media_id = (select id from public.media where tmdb_id = 1396)),
  row('Breaking Bad', 'Le Choix')::text,
  'the Timeline still reads the French titles');
reset role;

-- ============ A snapshot without English ============
-- An English text the snapshot doesn't carry is stored as missing, never as the French.
set local role service_role;
select public.apply_media_snapshot($json${
  "tmdb_id": 100002, "media_type": "movie", "title": "Comète",
  "poster_path": null, "backdrop_path": null, "release_date": "2026-12-02", "run": null
}$json$::jsonb);
reset role;
select is(
  (select row(title, title_en, original_title)::text from public.media where tmdb_id = 100002),
  row('Comète', null::text, null::text)::text,
  'a snapshot with no English stores none');

-- ============ Copies written before 0045 ============
-- A copy synced before 0045, then 0045 replayed over it.
set local role service_role;
select public.apply_media_snapshot($json${
  "tmdb_id": 200001, "media_type": "tv", "title": "Marée haute", "run": "running",
  "poster_path": null, "backdrop_path": null, "release_date": "2026-05-01",
  "seasons": [{"season_number": 1, "name": "Saison 1", "episodes": [
    {"episode_number": 1, "title": "Le rivage", "air_date": "2026-05-01"}]}]
}$json$::jsonb);
reset role;
update public.media set synced_at = '2026-11-30 02:00+00' where tmdb_id = 200001;
create temporary table before_0045 on commit drop as
  select * from public.media where tmdb_id in (200001, 693134);

do $$
declare s text;
begin
  for s in
    select unnest(statements) from supabase_migrations.schema_migrations
     where name = 'media_copy_in_english'
  loop
    execute s;
  end loop;
end;
$$;

select is(
  (select synced_at from public.media where tmdb_id = 200001), null,
  'a copy with no English is marked never synced, so the next sync fills it');
select is(
  (select to_jsonb(m) - 'synced_at' from public.media m where tmdb_id = 200001),
  (select to_jsonb(b) - 'synced_at' from before_0045 b where tmdb_id = 200001),
  'marking it changes nothing else on the copy');
select is(
  (select to_jsonb(m) from public.media m where tmdb_id = 693134),
  (select to_jsonb(b) from before_0045 b where tmdb_id = 693134),
  'a copy that already has its English keeps its synced_at');
select is(
  (select name from public.seasons
    where media_id = (select id from public.media where tmdb_id = 200001)),
  'Saison 1', 'its Seasons and Episodes stay as they were until the sync');

-- ============ Who writes ============
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ update public.media set title_en = 'Hijacked' where tmdb_id = 693134 $$,
  '42501', null, 'a signed-in user cannot change an English title');
reset role;

select * from finish();
rollback;
