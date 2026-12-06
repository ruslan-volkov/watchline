-- Paused entries are never part of Activity (GLOSSARY.md), but the Friend clause of the
-- read rules (0011) let any visible Friend read them, `snoozed` flag included, and the
-- Marks on them. Hiding them in the app would not be enough: the Data API can be queried
-- directly, the same hole 0020 closed for Rating notes.
--
-- Rejected: filtering Paused entries in the app's Friend queries. Privacy would rest on
-- every caller remembering the filter. Filtering rows in the policy means no select can
-- reach them, and `snoozed` is then only ever false for a Friend, so it reveals nothing.
--
-- Only the Friend clauses change; the owner clauses are identical to 0011. Unpausing
-- makes the entry and all its current Marks readable again, with nothing to restore.

drop policy if exists "watch_entries_select_own_or_visible_friend" on public.watch_entries;
create policy "watch_entries_select_own_or_visible_friend" on public.watch_entries
  for select using (
    user_id = auth.uid()
    or (
      not snoozed
      and private.are_friends(auth.uid(), user_id)
      and exists (select 1 from public.profiles p where p.id = user_id and p.activity_visible)
    )
  );

drop policy if exists "episode_progress_select_own_or_visible_friend" on public.episode_progress;
create policy "episode_progress_select_own_or_visible_friend" on public.episode_progress
  for select using (
    exists (
      select 1 from public.watch_entries e
      where e.id = entry_id
        and (
          e.user_id = auth.uid()
          or (
            not e.snoozed
            and private.are_friends(auth.uid(), e.user_id)
            and exists (select 1 from public.profiles p where p.id = e.user_id and p.activity_visible)
          )
        )
    )
  );
