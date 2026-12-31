-- A User can Block another User (GLOSSARY.md, Block). Apple's review guideline 1.2 asks for
-- it in apps where people reach each other, and Unfriend did not stop a new Friend Request.
--
-- One row per blocker and blocked User. Blocking is a plain insert and Unblock a plain
-- delete of the caller's own row, so each of two Users who blocked each other lifts only
-- their own block. Deleting either account deletes the row, through the profiles foreign
-- keys.
--
-- Everything a block stops already depends on a Friendship row: Activity and Recommendations
-- are read through private.are_friends (0011, 0014), Profiles through
-- private.has_friend_link, recommend-media sends only to accepted Friends, and
-- notify-friend-request and notify-friend-accepted only for a row that exists. So a block
-- does two things:
-- - its insert deletes the pair's row, the Friendship or the pending Friend Request either
--   way, in the same statement, by a trigger;
-- - while it stands, no row between the pair can be inserted: a restrictive policy on
--   friendships, which send_friend_request (security invoker, 0048) and a direct insert
--   both meet. The failure is the same 42501 as any refused insert.
-- search_profiles (security definer, so RLS does not reach it) leaves the pair out of each
-- other's results.
--
-- Only the blocker reads their blocks; the blocked User reads nothing, and so can't learn
-- that they are blocked. The policies call private.blocked_between, security definer, to
-- see the other direction too. The blocker lists the people they blocked, under « Personnes
-- bloquées », through blocked_profiles: security definer, and only the id, Username and avatar
-- that User Search already shows. A select policy on profiles would have let anyone found in
-- User Search be blocked and then read whole, timezone and settings included.
--
-- A Guest has no Friends (ADR 0007): they can't Block, and can't be Blocked, which
-- private.is_guest_account checks on the blocked id, from auth.users, as the JWT only
-- describes the caller.
--
-- Considered and rejected:
-- - A block_user function doing the delete and the insert: a direct insert into blocks
--   would then leave the Friendship standing. The trigger keeps both in one write, however
--   the row arrives.
-- - Restrictive policies on watch_entries, recommendations and profiles as well: they could
--   only ever refuse rows that a missing Friendship already hides.

create table public.blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create index idx_blocks_blocked on public.blocks (blocked_id);

create or replace function private.blocked_between(a uuid, b uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.blocks k
    where (k.blocker_id = a and k.blocked_id = b) or (k.blocker_id = b and k.blocked_id = a)
  );
$$;

revoke execute on function private.blocked_between(uuid, uuid) from public, anon;
grant execute on function private.blocked_between(uuid, uuid) to authenticated, service_role;

create or replace function private.is_guest_account(p_user_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select coalesce((select u.is_anonymous from auth.users u where u.id = p_user_id), false);
$$;

revoke execute on function private.is_guest_account(uuid) from public, anon;
grant execute on function private.is_guest_account(uuid) to authenticated, service_role;

create or replace function private.end_blocked_friendship()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.friendships f
   where (f.user_id = new.blocker_id and f.friend_id = new.blocked_id)
      or (f.user_id = new.blocked_id and f.friend_id = new.blocker_id);
  return new;
end;
$$;

revoke execute on function private.end_blocked_friendship() from public, anon, authenticated;

create trigger blocks_end_friendship
after insert on public.blocks
for each row execute function private.end_blocked_friendship();

alter table public.blocks enable row level security;

create policy "blocks_select_blocker" on public.blocks
  for select using (blocker_id = auth.uid());
create policy "blocks_insert_blocker" on public.blocks
  for insert with check (blocker_id = auth.uid() and not private.is_guest_account(blocked_id));
create policy "blocks_delete_blocker" on public.blocks
  for delete using (blocker_id = auth.uid());

create policy "blocks_no_guests" on public.blocks
  as restrictive for all to authenticated
  using (not private.is_guest()) with check (not private.is_guest());

revoke all on public.blocks from anon, authenticated, service_role;
grant select, insert, delete on public.blocks to authenticated;

create policy "friendships_insert_not_blocked" on public.friendships
  as restrictive for insert to authenticated
  with check (not private.blocked_between(user_id, friend_id));

create or replace function public.blocked_profiles()
returns table (id uuid, username text, avatar_url text, blocked_at timestamptz)
language sql
security definer
set search_path = public
stable
as $$
  select p.id, p.username, p.avatar_url, k.created_at
  from public.blocks k
  join public.profiles p on p.id = k.blocked_id
  where not private.is_guest()
    and k.blocker_id = auth.uid()
  order by k.created_at desc, k.blocked_id;
$$;

revoke execute on function public.blocked_profiles() from public, anon;
grant execute on function public.blocked_profiles() to authenticated;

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
    and not private.blocked_between(auth.uid(), p.id)
    and p.username ilike '%' || q || '%'
  order by p.username
  limit 20;
$$;
