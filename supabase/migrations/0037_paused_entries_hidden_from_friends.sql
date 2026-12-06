-- Paused entries are never part of Activity (GLOSSARY.md), yet the Friend clause of the
-- watch_entries read policy (0011) handed Friends every row, Paused ones included, and the
-- episode_progress policy did the same for their Marks. The Friend screen and the
-- « Regarde … » line showed them, and any Friend could read them, and the fact they were
-- Paused, through the Data API. Hiding them in the app wouldn't close that: the API can be
-- queried directly, the same hole 0020 closed for Rating notes.
--
-- The Friend clause of both policies now also requires the entry not to be Paused. These
-- filter rows, so no query reaches a Paused entry or its Marks as a Friend, and `snoozed`
-- is only ever false for them. Unpausing brings the entry back as it is now, with Marks
-- made while it was Paused. The owner clause is unchanged.
--
-- Rejected: filtering in the app's queries, which leaves the Data API open; and a view
-- for Friends, rejected in 0020 for the same reason (privacy resting on callers picking
-- the right relation).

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
