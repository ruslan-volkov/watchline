-- A User had no way to Report someone from inside the app (GLOSSARY.md, Report). Apple's review
-- guideline 1.2 asks for it, with a timely answer, in apps where people reach each other, next
-- to Block (0068). A Report is not Feedback (0061), which is about Ostensibly, nor an Error
-- Report, which says something broke: it is one User telling the maintainer about another.
--
-- Storage. As Feedback is: private.reports is in `private`, which PostgREST doesn't serve, no
-- app role holds a grant on it, and public.send_report, security definer, is the only way in.
-- Only the maintainer (the owner, in the SQL editor) reads, handles or deletes a Report
-- (docs/reports.md). The reported User is never told, and can't read it.
--
-- What is copied. The reported User can change their Username, and delete or keep the
-- Recommendations they sent, after the Report. So send_report copies, at the moment it is
-- sent, their current Username and the messages of every Recommendation they sent to the
-- reporter, oldest first. The app passes only who is reported, the reason and an optional
-- explanation: it can't supply, or forge, the copies. The reporter, the date and the Guest
-- check come from the session and private.now().
--
-- Who. Any User may report any other User, Friend or not, blocked or not: someone found in
-- User Search can harass through a Friend Request alone. A Guest has no Friends (ADR 0007),
-- so a Guest can't report, and can't be reported (private.is_guest_account, 0068). An
-- unknown id raises, so a stale screen doesn't store a Report about nobody.
--
-- Limit: 5 Reports per account per rolling 24 hours, raised as report_limit_reached with
-- errcode WL429, a class of the app's own, which the client tells apart from a failed send, as
-- for Feedback. The count is taken under a transaction-level advisory lock per reporter, so
-- two sends at once can't both pass it. There is no overall cap: Guests can't report, so
-- nobody can make accounts for free to flood the queue.
--
-- Alert. Each Report sends PostHog one `report_sent` event through
-- private.send_posthog_event() (0060), carrying the reason only: nothing about either
-- person or the explanation. An alert on that event, set up by hand (docs/reports.md),
-- tells the maintainer within the hour. The send runs as this function's owner, who reads
-- Vault and pg_net; it sends nothing where the secrets are missing, so the local stack
-- never does. A failed send leaves the Report stored: pg_net only queues it.
--
-- Retention. A Report is deleted 12 months after it was sent, handled or not, by a daily
-- pg_cron job at 04:50 UTC, after Feedback's. Both people reference auth.users with a
-- delete cascade, so Delete Account, the inactive-account erasure (0067) and the Guest
-- cleanup (0043) take a Report with either account, and need no change.
--
-- Considered and rejected:
-- - A table in `public` with an insert policy: the copies would then come from the app.
-- - Storing the reported User's avatar: the maintainer looks at the current one, and removes
--   it if it breaks the rules; a copy would keep a photo that has to go.

create type public.report_reason as enum (
  'harassment', 'hateful_or_sexual', 'offensive_profile', 'impersonation', 'spam', 'other'
);

create table private.reports (
  id bigint generated always as identity primary key,
  reporter uuid not null references auth.users (id) on delete cascade,
  reported uuid not null references auth.users (id) on delete cascade,
  reason public.report_reason not null,
  explanation text
    check (explanation = btrim(explanation, E' \t\r\n') and char_length(explanation) between 1 and 500),
  reported_username text,
  recommendation_messages text[] not null default '{}',
  sent_at timestamptz not null,
  handled_at timestamptz,
  check (reporter <> reported)
);

create index reports_reporter_sent_at_idx on private.reports (reporter, sent_at);
create index reports_reported_idx on private.reports (reported);
create index reports_sent_at_idx on private.reports (sent_at);

alter table private.reports enable row level security;
revoke all on private.reports from public, anon, authenticated, service_role;

create or replace function public.send_report(
  p_reported uuid,
  p_reason public.report_reason,
  p_explanation text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_reporter uuid := auth.uid();
  v_now timestamptz := private.now();
  v_explanation text := nullif(btrim(p_explanation, E' \t\r\n'), '');
begin
  if v_reporter is null then
    raise exception 'not_signed_in' using errcode = '42501';
  end if;
  if private.is_guest() or private.is_guest_account(p_reported) then
    raise exception 'guest_not_allowed' using errcode = '42501';
  end if;
  if not exists (select 1 from public.profiles p where p.id = p_reported) then
    raise exception 'reported_user_not_found' using errcode = 'P0002';
  end if;

  perform pg_advisory_xact_lock(hashtext('watchline.send_report'), hashtext(v_reporter::text));

  if (select count(*) from private.reports
       where reporter = v_reporter and sent_at > v_now - interval '24 hours') >= 5 then
    raise exception 'report_limit_reached' using errcode = 'WL429';
  end if;

  insert into private.reports (
    reporter, reported, reason, explanation, reported_username, recommendation_messages, sent_at)
  values (
    v_reporter, p_reported, p_reason, v_explanation,
    (select p.username from public.profiles p where p.id = p_reported),
    coalesce((select array_agg(r.message order by r.created_at, r.id)
                from public.recommendations r
               where r.sender_id = p_reported
                 and r.recipient_id = v_reporter
                 and r.message is not null), '{}'),
    v_now);

  perform private.send_posthog_event('report_sent', jsonb_build_object('reason', p_reason));
end;
$$;

revoke execute on function public.send_report(uuid, public.report_reason, text)
  from public, anon, service_role;
grant execute on function public.send_report(uuid, public.report_reason, text) to authenticated;

-- The maintainer's queue: unhandled first, then newest first. The current Username sits next
-- to the copied one, so a Username changed since the Report shows.
create view private.report_inbox as
  select r.id,
         r.reason,
         r.explanation,
         r.reported as reported_id,
         r.reported_username,
         p.username as reported_username_now,
         p.avatar_url as reported_avatar_url,
         r.recommendation_messages,
         r.reporter as reporter_id,
         r.sent_at,
         r.handled_at
    from private.reports r
    left join public.profiles p on p.id = r.reported
   order by r.handled_at is not null, r.sent_at desc, r.id desc;

revoke all on private.report_inbox from public, anon, authenticated, service_role;

create or replace function private.handle_report(p_id bigint)
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  update private.reports set handled_at = coalesce(handled_at, private.now()) where id = p_id;
  if not found then
    raise exception 'report % not found', p_id using errcode = 'P0002';
  end if;
end;
$$;

create or replace function private.delete_report(p_id bigint)
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  delete from private.reports where id = p_id;
  if not found then
    raise exception 'report % not found', p_id using errcode = 'P0002';
  end if;
end;
$$;

create or replace function private.delete_old_reports()
returns integer
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_deleted integer;
begin
  delete from private.reports where sent_at < private.now() - interval '12 months';
  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

revoke execute on function private.handle_report(bigint) from public, anon, authenticated, service_role;
revoke execute on function private.delete_report(bigint) from public, anon, authenticated, service_role;
revoke execute on function private.delete_old_reports() from public, anon, authenticated, service_role;

select cron.schedule(
  'watchline-delete-old-reports',
  '50 4 * * *',
  'select private.delete_old_reports()'
);
