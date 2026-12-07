-- A Guest (ADR 0007) holds `authenticated`, so the policies of 0001, 0004, 0006 and 0013
-- let them set a Username and an Avatar, upload an Avatar, save NAS settings and register
-- a device for push. A Guest has no Profile settings, no NAS and no push: these
-- restrictive policies refuse them, next to the permissive ones, which don't change.
--
-- profiles: writes only. A Guest still reads their own row, which the app loads at
-- sign-in, and the sign-up trigger (handle_new_user, 0001) still creates it: it is
-- `security definer`, so RLS doesn't apply to it. An update reaches no row rather than
-- raising, so the app's time zone write at sign-in (AuthContext) stays harmless for them.
-- Insert and update are separate policies because a restrictive `for all` would also hide
-- their own row from them.
--
-- storage.objects: insert, update and delete in the avatars bucket. Reading stays open, as
-- the bucket is public. Other buckets are left alone.
--
-- nas_webhook_tokens and push_tokens: `for all`, so a later grant can't open them.
--
-- push_recipients (0022) and digest_due_users (0033) run as `service_role`, where there is
-- no caller's JWT for is_guest() to read. They now leave Guests out by
-- auth.users.is_anonymous, so a device row written before this migration, or by a bug,
-- never makes a Guest a push recipient, the Daily Digest included. `is distinct from
-- true` keeps a user whose flag is null a User, the rule is_guest() follows. Signatures
-- and grants are unchanged; `create or replace` keeps the grants of 0022 and 0033.

create policy "profiles_insert_no_guests" on public.profiles
  as restrictive for insert to authenticated
  with check (not private.is_guest());

create policy "profiles_update_no_guests" on public.profiles
  as restrictive for update to authenticated
  using (not private.is_guest()) with check (not private.is_guest());

create policy "avatars_insert_no_guests" on storage.objects
  as restrictive for insert to authenticated
  with check (bucket_id <> 'avatars' or not private.is_guest());

create policy "avatars_update_no_guests" on storage.objects
  as restrictive for update to authenticated
  using (bucket_id <> 'avatars' or not private.is_guest())
  with check (bucket_id <> 'avatars' or not private.is_guest());

create policy "avatars_delete_no_guests" on storage.objects
  as restrictive for delete to authenticated
  using (bucket_id <> 'avatars' or not private.is_guest());

create policy "nas_webhook_tokens_no_guests" on public.nas_webhook_tokens
  as restrictive for all to authenticated
  using (not private.is_guest()) with check (not private.is_guest());

create policy "push_tokens_no_guests" on public.push_tokens
  as restrictive for all to authenticated
  using (not private.is_guest()) with check (not private.is_guest());

create or replace function public.push_recipients(user_ids uuid[], kind public.notification_kind)
returns table (user_id uuid, token text)
language sql
security definer
set search_path = public
stable
as $$
  select t.user_id, t.token
  from public.push_tokens t
  join public.profiles p on p.id = t.user_id
  join auth.users u on u.id = t.user_id
  where t.user_id = any (user_ids)
    and u.is_anonymous is distinct from true
    and case kind
          when 'digest'         then p.digest_enabled
          when 'friend_request' then p.friend_requests_enabled
          when 'recommendation' then p.recommendations_enabled
          when 'download'       then p.downloads_enabled
        end;
$$;

create or replace function public.digest_due_users(after uuid default null, page_size integer default 500)
returns table (user_id uuid)
language sql
security definer
set search_path = public
stable
as $$
  with clock as (
    select coalesce(nullif(current_setting('app.now', true), '')::timestamptz, now()) as at
  )
  select p.id
    from public.profiles p
    join auth.users u on u.id = p.id
    left join pg_catalog.pg_timezone_names z on z.name = p.timezone
    cross join clock
   where p.digest_enabled
     and u.is_anonymous is distinct from true
     and (after is null or p.id > after)
     and extract(hour from clock.at at time zone coalesce(z.name, 'Europe/Paris'))
         = extract(hour from p.digest_time)
     and exists (select 1 from public.push_tokens t where t.user_id = p.id)
   order by p.id
   limit page_size;
$$;
