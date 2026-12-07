-- A Guest (ADR 0007) holds `authenticated`, so the policies of 0001, 0011, 0019 and 0037
-- let them send, accept and decline Friend Requests, read a Friend's Activity and the
-- profiles they are linked to, and search_profiles (0003) both answered a Guest and listed
-- Guests to everyone. A Guest has no Friends: these restrictive policies refuse them, next
-- to the permissive ones, which don't change.
--
-- friendships: `for all`, so a Guest reads, sends, accepts and declines nothing.
--
-- watch_entries and episode_progress: select only, limited to the Guest's own rows. Not
-- `for all`: the list functions (track_media, mark_episodes, ...) stay open to Guests.
-- They are `security definer` (0031), so these policies don't reach them, and
-- `authenticated` has no direct write on these tables to guard. Their Timeline
-- (timeline_items, 0034) runs as the caller, so these policies cover it too, including
-- private.timeline_items called with someone else's id.
--
-- profiles: select limited to the Guest's own row, which the app loads at sign-in. Without
-- Friends they have no one else's Username or Avatar to show.
--
-- search_profiles is `security definer`, so RLS doesn't reach it. It now answers a Guest
-- with nothing, and leaves Guests out of everyone's results by auth.users.is_anonymous:
-- the JWT claim only describes the caller. `is distinct from true` keeps a user whose flag
-- is null a User, the rule is_guest() follows. Signature, search_path and grants are
-- unchanged; `create or replace` keeps the grants of 0003.

create policy "friendships_no_guests" on public.friendships
  as restrictive for all to authenticated
  using (not private.is_guest()) with check (not private.is_guest());

create policy "watch_entries_select_guest_own" on public.watch_entries
  as restrictive for select to authenticated
  using (not private.is_guest() or user_id = auth.uid());

create policy "episode_progress_select_guest_own" on public.episode_progress
  as restrictive for select to authenticated
  using (
    not private.is_guest()
    or exists (
      select 1 from public.watch_entries e where e.id = entry_id and e.user_id = auth.uid()
    )
  );

create policy "profiles_select_guest_own" on public.profiles
  as restrictive for select to authenticated
  using (not private.is_guest() or id = auth.uid());

create or replace function public.search_profiles(q text)
returns table (id uuid, username text, avatar_url text)
language sql
security definer
set search_path = public
stable
as $$
  select p.id, p.username, p.avatar_url
  from public.profiles p
  join auth.users u on u.id = p.id
  where not private.is_guest()
    and u.is_anonymous is distinct from true
    and p.username is not null
    and p.id <> auth.uid()
    and p.username ilike '%' || q || '%'
  order by p.username
  limit 20;
$$;
