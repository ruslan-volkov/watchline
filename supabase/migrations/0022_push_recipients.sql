-- Each edge function that sends a Notification used to read push_tokens itself and check
-- (or forget to check) the switch for its kind. The copies drifted: the Download
-- Notification checked no switch at all, and no function ever removed a device Expo said
-- was gone. The shared sender (supabase/functions/_shared/notify.ts) now asks the database
-- one question -- "which devices of these users want this kind?" -- and this migration is
-- the answer, plus the way to forget dead devices.
--
-- A column per kind rather than a table of kinds and switches: with four kinds, columns
-- are simpler, and push_recipients is the one place a kind is mapped to its column, so a
-- kind can never be sent without its switch being checked. An unknown kind raises instead
-- of returning nothing, so a typo in a caller fails loudly rather than silently sending
-- nobody anything.
--
-- push_recipients takes a list of users, so no caller ever reads every profile or every
-- device, which would run into the Data API's 1000-row cap.
--
-- Both functions are service-role only. They are SECURITY DEFINER so they need no new
-- table grants for service_role (forgetting would otherwise need DELETE on push_tokens),
-- and so they stay inside what they're written to do. Clients keep their own device
-- registration through the push_tokens policies; they have no use for either function.

alter table public.profiles
  add column if not exists downloads_enabled boolean not null default true;

create or replace function public.push_recipients(user_ids uuid[], kind text)
returns table (user_id uuid, token text)
language plpgsql
security definer
set search_path = public
stable
as $$
begin
  if kind not in ('digest', 'friend_request', 'recommendation', 'download') then
    raise exception 'unknown notification kind: %', kind using errcode = '22023';
  end if;

  return query
    select t.user_id, t.token
    from public.push_tokens t
    join public.profiles p on p.id = t.user_id
    where t.user_id = any (user_ids)
      and case kind
            when 'digest'         then p.digest_enabled
            when 'friend_request' then p.friend_requests_enabled
            when 'recommendation' then p.recommendations_enabled
            when 'download'       then p.downloads_enabled
          end;
end;
$$;

revoke execute on function public.push_recipients(uuid[], text) from public, anon, authenticated;
grant execute on function public.push_recipients(uuid[], text) to service_role;

-- Called with the tokens Expo answered DeviceNotRegistered. Returns how many devices were
-- removed, so the sender can report it.
create or replace function public.forget_push_tokens(tokens text[])
returns integer
language sql
security definer
set search_path = public
as $$
  with gone as (
    delete from public.push_tokens where token = any (tokens) returning 1
  )
  select count(*)::int from gone;
$$;

revoke execute on function public.forget_push_tokens(text[]) from public, anon, authenticated;
grant execute on function public.forget_push_tokens(text[]) to service_role;
