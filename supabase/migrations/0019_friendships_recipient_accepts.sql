-- Only the recipient can Accept a Friend Request (GLOSSARY.md, Accept). 0001's
-- friendships_update_involved let either side update a pending row, so the sender could
-- set their own request to `accepted` and read the recipient's Activity without consent.
--
-- The policy alone is not enough: the table-wide UPDATE grant from 0010 also let the
-- recipient rewrite user_id, pointing an incoming request at anyone and accepting it on
-- their behalf. Accepting is the app's only update (Decline, Cancel and Unfriend are
-- deletes), so the grant narrows to `status`.
--
-- The policy also pins the transition: `using` sees only pending rows and `with check`
-- admits only accepted ones, so the recipient cannot move an accepted Friendship back to
-- pending. Considered and rejected: a trigger checking the old and new status. The policy
-- predicate already says it, where a reader of the permissions looks.

drop policy "friendships_update_involved" on public.friendships;
create policy "friendships_update_recipient" on public.friendships
  for update using (friend_id = auth.uid() and status = 'pending')
  with check (friend_id = auth.uid() and status = 'accepted');

revoke update on public.friendships from authenticated;
grant update (status) on public.friendships to authenticated;
