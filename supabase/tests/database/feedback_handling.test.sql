begin;
select plan(24);

insert into auth.users (id, email, is_anonymous, created_at, last_sign_in_at) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@test.local', false, now(), now()),
  ('00000000-0000-0000-0000-00000000000b', 'bob@test.local', false, now(), now()),
  ('00000000-0000-0000-0000-00000000000c', 'carol@test.local', false, now(), now()),
  ('00000000-0000-0000-0000-0000000000a9', null, true, now(), now()),
  ('00000000-0000-0000-0000-0000000000aa', null, true,
     '2026-09-01 12:00:00+00', '2026-09-01 12:00:00+00');

create function pg_temp.send_at(p_sender uuid, p_guest boolean, p_at timestamptz,
                                p_kind public.feedback_kind, p_message text, p_wants_reply boolean,
                                p_email text, p_app public.feedback_app, p_app_version text,
                                p_os text, p_os_version text, p_language public.app_language)
returns void
language plpgsql
as $$
begin
  perform set_config('app.now', p_at::text, true);
  perform set_config('request.jwt.claims',
    json_build_object('sub', p_sender, 'role', 'authenticated', 'is_anonymous', p_guest)::text, true);
  set local role authenticated;
  perform public.send_feedback(p_kind, p_message, p_wants_reply, p_app, p_app_version, p_os,
                               p_os_version, p_language, 'production', p_email);
  reset role;
end;
$$;

select pg_temp.send_at('00000000-0000-0000-0000-00000000000a', false, '2026-12-18 12:00:00+00',
  'idea', 'Alice', true, null, 'mobile', '2.3.1', 'iOS', '18.2', 'fr');
select pg_temp.send_at('00000000-0000-0000-0000-00000000000b', false, '2026-12-19 12:00:00+00',
  'problem', 'Bob', false, null, 'web', '1.4.0', 'Firefox', '133', 'en');
select pg_temp.send_at('00000000-0000-0000-0000-0000000000a9', true, '2026-12-17 12:00:00+00',
  'problem', 'Invité avec e-mail', true, 'guest@example.test', 'web', '1.4.0', 'Safari', '18.1', 'fr');
select pg_temp.send_at('00000000-0000-0000-0000-0000000000aa', true, '2026-12-16 12:00:00+00',
  'idea', 'Invité sans e-mail', true, null, 'web', '1.4.0', 'Chrome', '131', 'en');
select pg_temp.send_at('00000000-0000-0000-0000-00000000000c', false, '2026-12-20 11:00:00+00',
  'idea', 'Carol', false, null, 'web', '1.4.0', 'Chrome', '131', 'en');
select set_config('app.now', '2026-12-20 11:30:00+00', true);
select private.handle_feedback((select id from private.feedback where message = 'Carol'), 400);

update auth.users set email = 'alice@new.test' where id = '00000000-0000-0000-0000-00000000000a';

select set_config('app.now', '2026-12-20 12:00:00+00', true);

select results_eq(
  $$select sender_id, message, reply_address from private.feedback_inbox$$,
  $$values ('00000000-0000-0000-0000-00000000000b'::uuid, 'Bob', null::text),
           ('00000000-0000-0000-0000-00000000000a'::uuid, 'Alice', 'alice@new.test'),
           ('00000000-0000-0000-0000-0000000000a9'::uuid, 'Invité avec e-mail', 'guest@example.test'),
           ('00000000-0000-0000-0000-0000000000aa'::uuid, 'Invité sans e-mail', null),
           ('00000000-0000-0000-0000-00000000000c'::uuid, 'Carol', null)$$,
  'the inbox lists unhandled Feedback newest first, then handled, with the reply address only when there is one to use');

select lives_ok(
  $$select private.handle_feedback((select id from private.feedback where message = 'Alice'), 412)$$,
  'the maintainer marks a Feedback handled with an issue number');
select results_eq(
  $$select handled_at, issue_number from private.feedback where message = 'Alice'$$,
  $$values ('2026-12-20 12:00:00+00'::timestamptz, 412)$$,
  'it is handled now, with that number');

select set_config('app.now', '2026-12-21 09:00:00+00', true);
select private.handle_feedback((select id from private.feedback where message = 'Alice'), 413);
select results_eq(
  $$select handled_at, issue_number from private.feedback where message = 'Alice'$$,
  $$values ('2026-12-20 12:00:00+00'::timestamptz, 413)$$,
  'handled again, the number is replaced and the first date kept');

select private.handle_feedback((select id from private.feedback where message = 'Bob'));
select results_eq(
  $$select handled_at, issue_number from private.feedback where message = 'Bob'$$,
  $$values ('2026-12-21 09:00:00+00'::timestamptz, null::integer)$$,
  'a Feedback can be handled without an issue number');

select results_eq(
  $$select message from private.feedback_inbox$$,
  $$values ('Invité avec e-mail'), ('Invité sans e-mail'), ('Carol'), ('Bob'), ('Alice')$$,
  'handled Feedback leaves the head of the inbox');

select private.reopen_feedback((select id from private.feedback where message = 'Alice'));
select results_eq(
  $$select handled_at, issue_number from private.feedback where message = 'Alice'$$,
  $$values (null::timestamptz, null::integer)$$,
  'reopening clears the handled date and the number');

select private.delete_feedback((select id from private.feedback where message = 'Bob'));
select ok(not exists (select 1 from private.feedback where message = 'Bob'),
  'the maintainer deletes one Feedback');
select is((select count(*)::integer from private.feedback), 4, 'and only that one');

select throws_ok('select private.handle_feedback(-1, 412)', 'P0002', null,
  'handling an unknown id raises');
select throws_ok('select private.reopen_feedback(-1)', 'P0002', null,
  'reopening an unknown id raises');
select throws_ok('select private.delete_feedback(-1)', 'P0002', null,
  'deleting an unknown id raises');

update auth.users set is_anonymous = false, email = 'signed.up@test.local'
  where id = '00000000-0000-0000-0000-0000000000a9';
select results_eq(
  $$select sent_as_guest, email from private.feedback
     where sender = '00000000-0000-0000-0000-0000000000a9'$$,
  $$values (true, 'guest@example.test')$$,
  'a Guest who signs up keeps their Feedback, still marked as sent by a Guest, with their typed email');
select is(
  (select reply_address from private.feedback_inbox
    where sender_id = '00000000-0000-0000-0000-0000000000a9'),
  'guest@example.test',
  'the reply address stays the email they typed, not their account''s');

insert into auth.users (id, email, is_anonymous) values
  ('00000000-0000-0000-0000-0000000000ab', null, true);
select pg_temp.send_at('00000000-0000-0000-0000-0000000000ab', true, '2026-12-21 08:00:00+00',
  'idea', 'Invité, puis inscrit', true, null, 'web', '1.4.0', 'Chrome', '131', 'en');
select set_config('app.now', '2026-12-21 09:00:00+00', true);
update auth.users set is_anonymous = false, email = 'ab@test.local'
  where id = '00000000-0000-0000-0000-0000000000ab';
select is(
  (select reply_address from private.feedback_inbox
    where sender_id = '00000000-0000-0000-0000-0000000000ab'),
  null,
  'a Guest who typed no email gets no reply address after signing up: they agreed to no account address');

delete from auth.users where id = '00000000-0000-0000-0000-00000000000a';
select ok(not exists (select 1 from private.feedback
                       where sender = '00000000-0000-0000-0000-00000000000a'),
  'Delete Account deletes the User''s Feedback');

select private.delete_inactive_guests();
select ok(not exists (select 1 from auth.users where id = '00000000-0000-0000-0000-0000000000aa'),
  'the Guest cleanup deletes the inactive Guest');
select ok(not exists (select 1 from private.feedback
                       where sender = '00000000-0000-0000-0000-0000000000aa'),
  'and their Feedback with them');

select pg_temp.send_at('00000000-0000-0000-0000-00000000000c', false, '2025-12-21 08:59:59+00',
  'idea', 'Vieux, traité', false, null, 'web', '1.0.0', 'Firefox', '120', 'fr');
select pg_temp.send_at('00000000-0000-0000-0000-00000000000c', false, '2025-12-21 08:59:59+00',
  'idea', 'Vieux, en attente', false, null, 'web', '1.0.0', 'Firefox', '120', 'fr');
select pg_temp.send_at('00000000-0000-0000-0000-00000000000c', false, '2025-12-21 09:00:01+00',
  'idea', 'Presque vieux', false, null, 'web', '1.0.0', 'Firefox', '120', 'fr');
select set_config('app.now', '2025-12-22 08:00:00+00', true);
select private.handle_feedback((select id from private.feedback where message = 'Vieux, traité'));
select set_config('app.now', '2026-12-21 09:00:00+00', true);

select is(private.delete_old_feedback(), 2,
  'the retention job deletes the two Feedback sent more than 12 months ago and says so');
select ok(not exists (select 1 from private.feedback where message like 'Vieux%'),
  'handled or not');
select ok(exists (select 1 from private.feedback where message = 'Presque vieux'),
  'a Feedback sent just under 12 months ago is kept');

select is(
  (select schedule from cron.job where jobname = 'watchline-delete-old-feedback'), '45 4 * * *',
  'pg_cron runs the retention job once a day');
select is(
  (select command from cron.job where jobname = 'watchline-delete-old-feedback'),
  'select private.delete_old_feedback()',
  'the job deletes in SQL, so a failed run is in cron.job_run_details for the collector');
select ok(not exists (
    select 1 from information_schema.routines
     where routine_schema = 'public'
       and routine_name in ('handle_feedback', 'reopen_feedback', 'delete_feedback', 'delete_old_feedback')),
  'none of the maintainer''s functions is in public, so PostgREST serves none');

select * from finish();
rollback;
