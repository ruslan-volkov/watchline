-- Paused entries are never part of Activity (GLOSSARY.md), but the Friend clause of the
-- read rules (0011) let any visible Friend read them, `snoozed` flag included, and the
-- Marks on them. Hiding them in the app would not be enough: the Data API can be queried
-- directly, the same hole 0020 closed for Rating notes.
--
-- Rejected: filtering Paused entries in the app's Friend queries. Privacy would rest on
-- every caller remembering the filter. Filtering rows in the policy means no select can
-- reach them, and `snoozed` is then only ever false for a Friend, so it reveals nothing.
--
-- The Friend clause, now Paused included, moves into one helper both policies call, so
-- the entry rule and the Mark rule can't drift apart. Only the Friend clauses change; the
-- owner clauses are identical to 0011. Unpausing makes the entry and all its current
-- Marks readable again, with nothing to restore.

-- ============ The Friend clause ============
-- Whether the signed-in user, as a Friend, may read an entry of p_owner's that is
-- Paused or not. Runs as the caller, like the clause it replaces, and lives in private
-- (0011) so it isn't an RPC endpoint.
create function private.can_see_activity(p_owner uuid, p_paused boolean)
returns boolean
language sql
security invoker
set search_path = public
stable
as $$
  select not p_paused
     and private.are_friends(auth.uid(), p_owner)
     and exists (select 1 from public.profiles p where p.id = p_owner and p.activity_visible);
$$;

revoke execute on function private.can_see_activity(uuid, boolean) from public, anon;
grant execute on function private.can_see_activity(uuid, boolean) to authenticated, service_role;

-- ============ The policies ============
drop policy if exists "watch_entries_select_own_or_visible_friend" on public.watch_entries;
create policy "watch_entries_select_own_or_visible_friend" on public.watch_entries
  for select using (
    user_id = auth.uid()
    or private.can_see_activity(user_id, snoozed)
  );

drop policy if exists "episode_progress_select_own_or_visible_friend" on public.episode_progress;
create policy "episode_progress_select_own_or_visible_friend" on public.episode_progress
  for select using (
    exists (
      select 1 from public.watch_entries e
      where e.id = entry_id
        and (e.user_id = auth.uid() or private.can_see_activity(e.user_id, e.snoozed))
    )
  );
