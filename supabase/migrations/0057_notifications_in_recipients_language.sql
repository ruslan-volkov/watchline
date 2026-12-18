-- Every Notification went out in French, whichever Language its recipient reads (spec #311).
-- The Edge Functions' shared sender (supabase/functions/_shared/notify.ts) now receives each
-- message in both Languages and picks one per recipient, so the one question it asks the
-- database, "which devices of these users want this kind?", answers with each recipient's
-- Language too. Picking there, rather than in each function, means no sender can forget it.
--
-- The Daily Digest names the Media, and the English title has sat beside the French one
-- since 0045. digest_items now returns it, `title_en` beside `title` and `episode_title_en`
-- beside `episode_title`, the columns private.timeline_items gained in 0056. The Digest
-- falls back to the French title when there is no English one.
--
-- Neither function takes a Language argument: the answer carries what the sender needs.
-- The existing columns keep their names, order and meaning and the new ones come last, so
-- the Edge Functions already deployed keep working until the new ones replace them. This
-- migration must be live before those functions: the deploy runs migrations first.
--
-- A function's return type can't change in place, so each is dropped and created again,
-- and its grants are restated: dropping a function drops them. push_recipients stays
-- security definer and still leaves Guests out (0022, 0041). digest_items stays security
-- invoker, so service_role's read rules on the Timeline still decide what comes back (0036).

drop function public.push_recipients(uuid[], public.notification_kind);

create function public.push_recipients(user_ids uuid[], kind public.notification_kind)
returns table (user_id uuid, token text, language public.app_language)
language sql
security definer
set search_path = public
stable
as $$
  select t.user_id, t.token, p.language
  from public.push_tokens t
  join public.profiles p on p.id = t.user_id
  join auth.users u on u.id = t.user_id
  where t.user_id = any (user_ids)
    and u.is_anonymous is distinct from true
    and case kind
          when 'digest'         then p.digest_enabled
          when 'friend_request' then p.friend_requests_enabled
          when 'recommendation' then p.recommendations_enabled
          when 'download'       then p.downloads_enabled
        end;
$$;

revoke execute on function public.push_recipients(uuid[], public.notification_kind) from public, anon, authenticated;
grant execute on function public.push_recipients(uuid[], public.notification_kind) to service_role;

drop function public.digest_items(uuid[]);

create function public.digest_items(p_users uuid[])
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
  episode_title text,
  title_en text,
  episode_title_en text
)
language sql
security invoker
set search_path = public
stable
as $$
  select u.id, t.entry_id, t.media_id, t.tmdb_id, t.media_type, t.title, t.poster_path,
         t.backdrop_path, t.kind, t.date, t.season_number, t.episode_number, t.episode_title,
         t.title_en, t.episode_title_en
    from unnest(p_users) as u(id)
    cross join lateral private.timeline_items(u.id) t
   where t.date = private.today(u.id);
$$;

revoke execute on function public.digest_items(uuid[]) from public, anon, authenticated;
grant execute on function public.digest_items(uuid[]) to service_role;
