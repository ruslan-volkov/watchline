-- Someone who hits a problem in Watchline, or has an idea for it, had no way to say so from
-- inside the app: Error Reports say that something broke, never what the person was trying
-- to do (spec #421). Feedback is what a User or a Guest writes on purpose, in their own
-- words, so it lands in Watchline's own database, where only the maintainer reads it, and
-- the maintainer restates it as an issue when it deserves one (docs/feedback.md). Rejected:
-- a third-party form or an issue opened directly, which would put a person's words, and who
-- they are, somewhere public or outside Watchline.
--
-- GUESTS ARE DELIBERATELY ALLOWED. The house rule (ADR 0007, the database-migrations skill)
-- is to refuse a Guest everything outside their own list. Feedback is the exception: a
-- Guest is the person most likely to be stuck, and what stops them signing up is what the
-- maintainer most needs to hear. So send_feedback has no guest_not_allowed check, and
-- guests.test.sql has no refusal for it; feedback.test.sql sends as a Guest instead.
--
-- Storage. private.feedback is in `private`, which PostgREST doesn't serve, and no app role
-- holds any grant on it, so nobody but the maintainer (the owner, in the SQL editor) reads,
-- changes or deletes a Feedback. The sender references auth.users with a delete cascade, as
-- guest_conversions does (0059): Delete Account (the delete-account Edge Function deletes
-- the auth user) and the Guest cleanup (0043) take a person's Feedback with them and need
-- no change. A Guest who signs up keeps the same id, so their Feedback, and the email they
-- typed, stay theirs. sent_as_guest records what they were when sending.
--
-- A User's email is never stored: the inbox looks up their current address, and only when
-- they agreed to a reply. A typed email is accepted from a Guest only, and only with a
-- reply wanted, table checks, so send_feedback can't be the only thing standing between a
-- User, or a Guest who declined a reply, and a stored address. The
-- checks (message 1 to 2,000 characters, stored trimmed; email at most 254 characters, the
-- longest an address can be, and shaped like one; a short maximum on every context field)
-- live on the table, so the database refuses a bad row however it is written. The email's
-- shape is loose on purpose, something@something.something with no spaces: the form catches
-- typos, and a stricter pattern would refuse real addresses.
--
-- Context is what the form says it sends, nothing more: the app and its version, the OS or
-- browser and its version, the screen as a route template (null when no route resolved),
-- the Language and app_env. No IP, and no CAPTCHA: docs/feedback.md says when Turnstile
-- comes in.
--
-- Sending. public.send_feedback is the only way in. It is security definer, since
-- authenticated has no grant on the table, and takes the sender, the Guest flag and the date
-- from the session (auth.uid(), private.is_guest()) and the clock, never from the caller:
-- there are no arguments for them. "Now" reads app.now, as in 0043 and 0058, so pgTAP can
-- pin the clock. It returns nothing: nobody reads Feedback back in the app. A send whose
-- answer is lost may be stored twice on retry; that is accepted.
--
-- Limits, per rolling 24 hours: 5 per account, and 100 for all Feedback sent as a Guest,
-- since anyone can become a Guest and a flood of them would fill the maintainer's queue.
-- Users have no overall cap, so a Guest flood never silences them. Both raise
-- feedback_limit_reached with errcode WL429 (a class of Watchline's own, so it is never a
-- Postgres error), which the client tells apart from "sending failed". The counts are taken
-- under one transaction-level advisory lock, so two sends at once can't both pass a limit.
-- One lock for every send serializes them; at Feedback's volume that costs nothing, and a
-- lock per account would still let simultaneous Guests pass the shared cap.
--
-- Reading and handling. private.feedback_inbox lists unhandled Feedback first, then newest
-- first, with the reply address: the typed email, or the account's current email when a
-- User agreed to a reply, or null. private.handle_feedback, reopen_feedback and
-- delete_feedback are run by the maintainer in the SQL editor; each raises on an unknown id
-- so a typo doesn't pass silently. Nothing in `private` is granted to an app role.
--
-- Retention. Feedback is deleted 12 months after it was sent, handled or not, by a daily
-- pg_cron job at 04:45 UTC, after the Guest cleanup. It runs in SQL, so a failed run shows
-- in cron.job_run_details and the hourly collector (0060) reports it. cron.schedule upserts
-- on the job name, so replaying this is safe.

create type public.feedback_kind as enum ('problem', 'idea');
create type public.feedback_app as enum ('mobile', 'web');

create table private.feedback (
  id bigint generated always as identity primary key,
  sender uuid not null references auth.users (id) on delete cascade,
  sent_as_guest boolean not null,
  kind public.feedback_kind not null,
  message text not null
    check (message = btrim(message, E' \t\r\n') and char_length(message) between 1 and 2000),
  wants_reply boolean not null,
  email text
    check (char_length(email) <= 254 and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  app public.feedback_app not null,
  app_version text not null check (char_length(app_version) <= 32),
  os text not null check (char_length(os) <= 40),
  os_version text not null check (char_length(os_version) <= 40),
  screen text check (char_length(screen) <= 200),
  language public.app_language not null,
  app_env text not null check (char_length(app_env) <= 20),
  sent_at timestamptz not null,
  handled_at timestamptz,
  issue_number integer check (issue_number > 0),
  constraint feedback_email_from_guests_only check (email is null or sent_as_guest),
  constraint feedback_email_only_for_a_reply check (email is null or wants_reply)
);

create index feedback_sender_sent_at_idx on private.feedback (sender, sent_at);
create index feedback_guest_sent_at_idx on private.feedback (sent_at) where sent_as_guest;
create index feedback_sent_at_idx on private.feedback (sent_at);

alter table private.feedback enable row level security;
revoke all on private.feedback from public, anon, authenticated, service_role;

create or replace function public.send_feedback(
  p_kind public.feedback_kind,
  p_message text,
  p_wants_reply boolean,
  p_app public.feedback_app,
  p_app_version text,
  p_os text,
  p_os_version text,
  p_language public.app_language,
  p_app_env text,
  p_email text default null,
  p_screen text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sender uuid := auth.uid();
  v_guest boolean := private.is_guest();
  v_now timestamptz := coalesce(nullif(current_setting('app.now', true), '')::timestamptz, now());
begin
  if v_sender is null then
    raise exception 'not_signed_in' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtext('watchline.send_feedback'));

  if (select count(*) from private.feedback
       where sender = v_sender and sent_at > v_now - interval '24 hours') >= 5
     or (v_guest and (select count(*) from private.feedback
       where sent_as_guest and sent_at > v_now - interval '24 hours') >= 100) then
    raise exception 'feedback_limit_reached' using errcode = 'WL429';
  end if;

  insert into private.feedback (
    sender, sent_as_guest, kind, message, wants_reply, email, app, app_version, os,
    os_version, screen, language, app_env, sent_at)
  values (
    v_sender, v_guest, p_kind, btrim(p_message, E' \t\r\n'), p_wants_reply, p_email, p_app, p_app_version,
    p_os, p_os_version, p_screen, p_language, p_app_env, v_now);
end;
$$;

revoke execute on function public.send_feedback(
  public.feedback_kind, text, boolean, public.feedback_app, text, text, text,
  public.app_language, text, text, text) from public, anon, service_role;
grant execute on function public.send_feedback(
  public.feedback_kind, text, boolean, public.feedback_app, text, text, text,
  public.app_language, text, text, text) to authenticated;

-- The maintainer's queue. A User's address is read from auth.users at query time, so it is
-- their current one, and only when they agreed; a Guest's typed email is shown as typed,
-- also after they sign up, and an account address is never shown for Feedback sent as a
-- Guest, who agreed to no address but the one they typed.
create view private.feedback_inbox as
  select f.id,
         f.sender as sender_id,
         f.sent_as_guest,
         f.kind,
         f.message,
         coalesce(f.email,
                  case when f.wants_reply and not f.sent_as_guest then u.email end)
           as reply_address,
         f.app,
         f.app_version,
         f.os,
         f.os_version,
         f.screen,
         f.language,
         f.app_env,
         f.sent_at,
         f.handled_at,
         f.issue_number
    from private.feedback f
    join auth.users u on u.id = f.sender
   order by f.handled_at is not null, f.sent_at desc, f.id desc;

revoke all on private.feedback_inbox from public, anon, authenticated, service_role;

create or replace function private.handle_feedback(p_id bigint, p_issue_number integer default null)
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  update private.feedback
     set handled_at = coalesce(handled_at,
           coalesce(nullif(current_setting('app.now', true), '')::timestamptz, now())),
         issue_number = p_issue_number
   where id = p_id;
  if not found then
    raise exception 'feedback % not found', p_id using errcode = 'P0002';
  end if;
end;
$$;

create or replace function private.reopen_feedback(p_id bigint)
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  update private.feedback set handled_at = null, issue_number = null where id = p_id;
  if not found then
    raise exception 'feedback % not found', p_id using errcode = 'P0002';
  end if;
end;
$$;

create or replace function private.delete_feedback(p_id bigint)
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  delete from private.feedback where id = p_id;
  if not found then
    raise exception 'feedback % not found', p_id using errcode = 'P0002';
  end if;
end;
$$;

create or replace function private.delete_old_feedback()
returns integer
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_deleted integer;
begin
  delete from private.feedback
   where sent_at < coalesce(nullif(current_setting('app.now', true), '')::timestamptz, now())
                    - interval '12 months';
  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

revoke execute on function private.handle_feedback(bigint, integer) from public, anon, authenticated, service_role;
revoke execute on function private.reopen_feedback(bigint) from public, anon, authenticated, service_role;
revoke execute on function private.delete_feedback(bigint) from public, anon, authenticated, service_role;
revoke execute on function private.delete_old_feedback() from public, anon, authenticated, service_role;

select cron.schedule(
  'watchline-delete-old-feedback',
  '45 4 * * *',
  'select private.delete_old_feedback()'
);
