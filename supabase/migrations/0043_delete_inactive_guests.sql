-- ADR 0007: a Guest who never signs up is deleted with their data after 30 days without
-- activity, silently. We have neither their email nor a device to warn, and an abandoned
-- trial would otherwise keep its Guest and their list forever. A User
-- (is_anonymous false, which includes a Guest who signed up) is never touched, however
-- old. Catalogue rows (Media, Seasons, Episodes) the Guest caused stay: every user shares
-- them, and the nightly sync only refreshes tracked ones.
--
-- Last activity is the latest of auth.users.last_sign_in_at, auth.users.created_at, the
-- latest refresh of one of the Guest's sessions (auth.sessions) and the latest
-- watch_entries.updated_at among the Guest's entries:
-- - last_sign_in_at is the sign-in. It is null for a Guest GoTrue never signed in again,
--   so created_at is the floor, which also covers a Guest who wrote nothing or Removed
--   everything.
-- - The session refresh is the visit. A Guest's access token lasts an hour (jwt_expiry),
--   and supabase-js refreshes it when the app opens with an expired one, which moves the
--   session's updated_at and refreshed_at. So a Guest who comes back only to read their
--   list stays, as a User would: losing it silently would punish the Guest most likely to
--   sign up. A token refresh does not move last_sign_in_at, which is why the sign-in alone
--   is not enough. auth.sessions is GoTrue's table, not a public API: if an upgrade
--   renames these columns, this migration's pgTAP test fails before the push.
-- - watch_entries.updated_at is the write: the updated_at trigger (0001) moves it on every
--   update of an entry, and every list function writes the entry, a Mark, a Rating, a note
--   (0021) and Paused included. last_activity_at (0038) was rejected: it ignores Rating,
--   notes and Paused, so a Guest who only rated titles for a month would look inactive.
--   A Reopen (0026), which no person made, also moves updated_at; it can only keep a
--   Guest longer, never delete one early.
-- A Remove leaves no row to read, so it counts only through the session it came with.
-- A tab left visible keeps refreshing its session, so a Guest who leaves Watchline on
-- screen is kept too; that costs one Guest's rows, and the cleanup is for abandoned trials.
--
-- The deletion adds no delete path of its own. Deleting the auth.users row cascades to
-- the profile (0001), then to watch_entries, then to episode_progress (Marks) and
-- watch_entry_notes (Rating notes, 0020). Every other table that holds a user's rows
-- (friendships, push_tokens, nas_webhook_tokens, recommendations, recommendation_inbox)
-- cascades from profiles too, though a Guest is refused all of them (0040 to 0042).
-- GoTrue's own tables (sessions, identities, ...) cascade from auth.users. A Guest cannot
-- upload an Avatar (0041), so storage holds nothing of theirs.
--
-- The function lives in `private`, so PostgREST does not serve it, and nobody but its
-- owner may run it: listing and deleting every inactive Guest is no caller's business.
-- It runs as the invoker: pg_cron runs the job as the role that scheduled it (the
-- migration's owner), which already deletes from auth.users. "Now" reads app.now, as in
-- 0027 and 0035, so pgTAP can pin the clock.
--
-- The job calls it in SQL, once a day at 04:30 UTC, after the nightly (02:00) and weekly
-- (03:00) syncs. Rejected: an Edge Function deleting through the admin API, which would
-- need a Vault secret and an HTTP call for what one statement does; the cascade is the
-- same either way. cron.schedule upserts on the job name, so replaying this is safe.

create or replace function private.delete_inactive_guests()
returns integer
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_cutoff timestamptz :=
    coalesce(nullif(current_setting('app.now', true), '')::timestamptz, now())
    - interval '30 days';
  v_deleted integer;
begin
  -- greatest() ignores the null last_sign_in_at and refreshed_at. A session refreshed or
  -- an entry written after the cutoff keeps the Guest, which is the same as comparing the
  -- latest one.
  delete from auth.users u
   where u.is_anonymous
     and greatest(u.last_sign_in_at, u.created_at) <= v_cutoff
     and not exists (
       select 1 from public.watch_entries w
        where w.user_id = u.id
          and w.updated_at > v_cutoff)
     -- refreshed_at is a timestamp without time zone, in UTC.
     and not exists (
       select 1 from auth.sessions s
        where s.user_id = u.id
          and greatest(s.updated_at, s.refreshed_at at time zone 'UTC') > v_cutoff);
  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

revoke execute on function private.delete_inactive_guests() from public, anon, authenticated;

select cron.schedule(
  'watchline-delete-inactive-guests',
  '30 4 * * *',
  $job$ select private.delete_inactive_guests(); $job$
);
