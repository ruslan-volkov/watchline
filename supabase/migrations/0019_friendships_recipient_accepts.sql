-- Only the recipient can Accept a Friend Request (GLOSSARY.md, Accept). 0001's
-- friendships_update_involved let either side update a pending row, so the sender could
-- set their own request to `accepted` and read the recipient's Activity without consent.
--
-- The policy alone is not enough: the table-wide UPDATE grant from 0010 also let the
-- recipient rewrite user_id, pointing an incoming request at anyone and accepting it on
-- their behalf. Accepting is the app's only update (Decline, Cancel and Unfriend are
-- deletes), so the grant narrows to `status`.
--
-- Considered and rejected: a trigger checking the old and new status. It would say the
-- same thing as the policy and the grant, in a place a reader of the permissions misses.

drop policy "friendships_update_involved" on public.friendships;
create policy "friendships_update_recipient" on public.friendships
  for update using (friend_id = auth.uid())
  with check (friend_id = auth.uid());

revoke update on public.friendships from authenticated;
grant update (status) on public.friendships to authenticated;
