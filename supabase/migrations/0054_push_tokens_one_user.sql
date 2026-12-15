-- A phone received the same Daily Digest once for each account ever signed in on it
-- (#292). push_tokens was unique on (user_id, token) only (0004), so one Expo token could
-- belong to several Users, and signing out left the token with the account that left.
-- push_recipients (0022) then sent each of them their own Digest on the same phone, which
-- also showed the last account's list to whoever held the phone next.
--
-- A device belongs to one User at a time: token is unique, and registering a token moves
-- it to the caller. RLS rightly forbids the caller to update another User's row, so the
-- move is register_push_token, a security definer function that only ever gives the token
-- to auth.uid() and refuses Guests (guest_not_allowed, as push_tokens_no_guests in 0041
-- does for the table). The app's sign-out also deletes its own token while the session
-- still holds; when that fails, this constraint covers it at the next registration.
--
-- The backfill keeps, for each token, the row created last: that is the account signed in
-- last on the device. push_tokens has no trigger, so the delete touches nothing else.
--
-- unique (user_id, token) and the direct insert grant (0010) stay: app builds already in
-- the stores upsert with onConflict 'user_id,token', and PostgREST refuses that without a
-- matching constraint. Their insert of a token another User holds now fails with 23505,
-- which they report as a failed registration, rather than doubling the Digest.
--
-- Considered and rejected:
-- - An update policy letting the caller take over another User's row: it would also let
--   them read whose device it was, and move any column, not just user_id.
-- - Deleting the other Users' rows in a trigger on insert: a security definer trigger on
--   the Data API's insert path is harder to read than one function the app calls by name.

delete from public.push_tokens t
 using public.push_tokens newer
 where newer.token = t.token
   and (newer.created_at, newer.id) > (t.created_at, t.id);

alter table public.push_tokens add constraint push_tokens_token_key unique (token);

create function public.register_push_token(p_token text, p_platform text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
begin
  if private.is_guest() then
    raise exception 'guest_not_allowed' using errcode = '42501';
  end if;
  if v_me is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  insert into public.push_tokens (user_id, token, platform)
  values (v_me, p_token, p_platform)
  on conflict (token) do update
    set user_id = excluded.user_id,
        platform = excluded.platform,
        created_at = now()
    where push_tokens.user_id is distinct from excluded.user_id
       or push_tokens.platform is distinct from excluded.platform;
end;
$$;

revoke execute on function public.register_push_token(text, text) from public, anon;
grant execute on function public.register_push_token(text, text) to authenticated;
