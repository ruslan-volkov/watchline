-- Sending a Friend Request to someone who has already sent you one Accepts theirs
-- (GLOSSARY.md, Accept). Sending was a plain insert, and the only uniqueness was the
-- ordered pair (user_id, friend_id) from 0001, so the recipient's send made a second,
-- separate pending row: two requests between the same two users, each waiting on the other.
--
-- One row per pair, whichever way: a unique index on the unordered pair. A reverse insert
-- next to a pending request, or next to a Friendship, now fails with 23505 instead of
-- opening a second request, whether it comes through send_friend_request or the Data API.
--
-- send_friend_request(friend) is how the app sends. When the friend has a request pending
-- to the caller, it Accepts that one; otherwise it inserts a pending request from the
-- caller. It returns which happened, and the row, so the app tells the right person: the
-- recipient of a sent request, or the sender of the accepted one.
--
-- It runs as the caller (security invoker), so the policies still decide: the update is
-- friendships_update_recipient (0019), which only lets the recipient Accept, and the
-- insert is friendships_insert_requester (0047), pending only. A sender sending again hits
-- the unique index and Accepts nothing. A Guest is refused by friendships_no_guests (0042).
--
-- Considered and rejected:
-- - A rule in the app only (search offering « Accepter » for an incoming request): the
--   Data API would still let the recipient insert a second row.
-- - A trigger turning the reverse insert into an Accept: an insert that updates another row
--   and returns nothing reads as a failed send to PostgREST, and the app could not tell
--   which Notification to send.

create type public.friend_request_outcome as enum ('sent', 'accepted');

-- The index cannot build while a pair already has two rows, and the bug above wrote such
-- pairs. Resolve them as the rule would have: two users who each sent the other a request
-- are Friends, through the first one; a request next to a Friendship goes. friendships has
-- no trigger, so these touch only the rows they resolve.
update public.friendships f
   set status = 'accepted'
 where f.status = 'pending'
   and exists (
     select 1 from public.friendships r
      where r.user_id = f.friend_id
        and r.friend_id = f.user_id
        and r.status = 'pending'
        and (r.created_at, r.id) > (f.created_at, f.id)
   );

delete from public.friendships f
 using public.friendships r
 where r.user_id = f.friend_id
   and r.friend_id = f.user_id
   and (
     (f.status = 'pending' and r.status = 'accepted')
     or (f.status = r.status and (f.created_at, f.id) > (r.created_at, r.id))
   );

create unique index friendships_pair_key on public.friendships (
  least(user_id, friend_id), greatest(user_id, friend_id)
);

create function public.send_friend_request(p_friend_id uuid)
returns table (outcome public.friend_request_outcome, friendship_id uuid)
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_id uuid;
begin
  update public.friendships f
     set status = 'accepted'
   where f.user_id = p_friend_id
     and f.friend_id = v_me
     and f.status = 'pending'
  returning f.id into v_id;
  if v_id is not null then
    return query select 'accepted'::public.friend_request_outcome, v_id;
    return;
  end if;

  insert into public.friendships (user_id, friend_id, status)
  values (v_me, p_friend_id, 'pending')
  returning id into v_id;
  return query select 'sent'::public.friend_request_outcome, v_id;
end;
$$;

revoke execute on function public.send_friend_request(uuid) from public, anon;
grant execute on function public.send_friend_request(uuid) to authenticated;
