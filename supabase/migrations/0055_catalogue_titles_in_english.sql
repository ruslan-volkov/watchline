-- The lists, the Timeline and the Friends list showed the French title to every User, since
-- the database functions behind the Timeline and the Friends' latest Watching title only
-- returned media.title and episodes.title. The English copy has sat beside it since 0045,
-- and the reader picks the column for its User's Language (docs/adr/0012), so these
-- functions now return it too: `title_en` beside `title`, and `episode_title_en` beside
-- `episode_title` where a row has an Episode.
--
-- They take no Language argument: both texts come back and the app picks. The existing
-- columns keep their names, order and meaning and the English ones come last, so an older
-- app reading the columns it names keeps working. Rejected: a Language argument, which
-- would change the signature older apps call.
--
-- A function's return type can't change in place, so each one is dropped and created
-- again, still `security invoker` so the read rules on watch_entries, friendships and
-- media decide what comes back (0034, 0037, 0042, 0050), and its grants are restated:
-- dropping a function drops them.
--
-- public.digest_items read `t.*` from private.timeline_items, which would now hand it the
-- English columns its declared return type doesn't hold. Its body names the columns it
-- returns instead, so its answer is unchanged; the Notifications work changes what it
-- returns (spec #311).

drop function public.timeline_items();
drop function private.timeline_items(uuid);

create function private.timeline_items(p_user_id uuid)
returns table (
  entry_id uuid,
  media_id uuid,
  tmdb_id integer,
  media_type public.media_type,
  title text,
  poster_path text,
  backdrop_path text,
  kind public.timeline_item_kind,
  date date,
  season_number integer,
  episode_number integer,
  episode_title text,
  title_en text,
  episode_title_en text
)
language sql
security invoker
set search_path = public
stable
as $$
  select e.id, m.id, m.tmdb_id, m.media_type, m.title, m.poster_path, m.backdrop_path,
         (case m.media_type when 'movie' then 'release' else 'premiere' end)
           ::public.timeline_item_kind,
         m.release_date, null::integer, null::integer, null::text,
         m.title_en, null::text
    from public.watch_entries e
    join public.media m on m.id = e.media_id
   where e.user_id = p_user_id and e.status = 'plan_to_watch' and not e.paused

  union all

  select e.id, m.id, m.tmdb_id, m.media_type, m.title, m.poster_path, m.backdrop_path,
         'episode'::public.timeline_item_kind, nx.air_date,
         nx.season_number, nx.episode_number, nx.title,
         m.title_en, nx.title_en
    from public.watch_entries e
    join public.media m on m.id = e.media_id
    left join lateral (
      select p.season_number, p.episode_number
        from public.episode_progress p
        join public.episodes ep
          on ep.media_id = e.media_id
         and ep.season_number = p.season_number and ep.episode_number = p.episode_number
       where p.entry_id = e.id and p.season_number > 0
       order by p.season_number desc, p.episode_number desc
       limit 1
    ) furthest on true
    left join lateral (
      select ep.season_number, ep.episode_number, ep.title, ep.title_en, ep.air_date
        from public.episodes ep
       where ep.media_id = e.media_id and ep.season_number > 0
         and (ep.season_number, ep.episode_number)
             > (coalesce(furthest.season_number, 0), coalesce(furthest.episode_number, -1))
       order by ep.season_number, ep.episode_number
       limit 1
    ) nx on true
   where e.user_id = p_user_id and e.status = 'watching' and not e.paused
     and m.media_type = 'tv'
     and (nx.season_number is not null or m.run in ('running', 'unreleased'));
$$;

revoke execute on function private.timeline_items(uuid) from public, anon;
grant execute on function private.timeline_items(uuid) to authenticated, service_role;

create function public.timeline_items()
returns table (
  entry_id uuid,
  media_id uuid,
  tmdb_id integer,
  media_type public.media_type,
  title text,
  poster_path text,
  backdrop_path text,
  kind public.timeline_item_kind,
  date date,
  season_number integer,
  episode_number integer,
  episode_title text,
  title_en text,
  episode_title_en text
)
language sql
security invoker
set search_path = public
stable
as $$
  select * from private.timeline_items(auth.uid());
$$;

revoke execute on function public.timeline_items() from public, anon;
grant execute on function public.timeline_items() to authenticated;

create or replace function public.digest_items(p_users uuid[])
returns table (
  user_id uuid,
  entry_id uuid,
  media_id uuid,
  tmdb_id integer,
  media_type public.media_type,
  title text,
  poster_path text,
  backdrop_path text,
  kind public.timeline_item_kind,
  date date,
  season_number integer,
  episode_number integer,
  episode_title text
)
language sql
security invoker
set search_path = public
stable
as $$
  select u.id, t.entry_id, t.media_id, t.tmdb_id, t.media_type, t.title, t.poster_path,
         t.backdrop_path, t.kind, t.date, t.season_number, t.episode_number, t.episode_title
    from unnest(p_users) as u(id)
    cross join lateral private.timeline_items(u.id) t
   where t.date = private.today(u.id);
$$;

revoke execute on function public.digest_items(uuid[]) from public, anon, authenticated;
grant execute on function public.digest_items(uuid[]) to service_role;

drop function public.friends_watching();

create function public.friends_watching()
returns table (
  id uuid,
  user_id uuid,
  status public.watch_status,
  rating numeric,
  last_activity_at timestamptz,
  tmdb_id integer,
  media_type public.media_type,
  title text,
  poster_path text,
  title_en text
)
language sql
security invoker
set search_path = public
stable
as $$
  select distinct on (e.user_id)
         e.id, e.user_id, e.status, e.rating, e.last_activity_at,
         m.tmdb_id, m.media_type, m.title, m.poster_path, m.title_en
    from public.watch_entries e
    join public.media m on m.id = e.media_id
   where e.status = 'watching'
     and exists (
       select 1 from public.friendships f
        where f.status = 'accepted'
          and ((f.user_id = auth.uid() and f.friend_id = e.user_id)
            or (f.friend_id = auth.uid() and f.user_id = e.user_id))
     )
   order by e.user_id, e.last_activity_at desc, e.id desc;
$$;

revoke execute on function public.friends_watching() from public, anon;
grant execute on function public.friends_watching() to authenticated;
