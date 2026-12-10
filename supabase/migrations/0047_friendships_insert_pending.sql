-- A User sends a Friend Request only as pending. 0001's friendships_insert_requester
-- checked only that the sender is the caller, so a User could insert a row already
-- `accepted` and become Friends with anyone, reading their Activity without the
-- recipient's Accept. 0019 closed the same consent gap on update; the insert path was
-- missed. Accept stays the recipient's update, under friendships_update_recipient.
--
-- The Guest refusal (friendships_no_guests, 0042) is a separate restrictive policy and
-- still applies.

drop policy "friendships_insert_requester" on public.friendships;
create policy "friendships_insert_requester" on public.friendships
  for insert with check (user_id = auth.uid() and status = 'pending');
