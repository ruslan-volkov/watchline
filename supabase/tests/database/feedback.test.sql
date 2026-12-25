begin;
select plan(44);

insert into auth.users (id, email, is_anonymous) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@test.local', false),
  ('00000000-0000-0000-0000-0000000000a9', null, true);

select set_config('app.now', '2026-12-20 12:00:00+00', true);

select ok(has_function_privilege('authenticated',
    'public.send_feedback(public.feedback_kind, text, boolean, public.feedback_app, text, text, text, public.app_language, text, text, text)',
    'execute'),
  'authenticated (a User or a Guest) can send Feedback');
select ok(not has_function_privilege('anon',
    'public.send_feedback(public.feedback_kind, text, boolean, public.feedback_app, text, text, text, public.app_language, text, text, text)',
    'execute'),
  'anon cannot send Feedback');
select ok(not has_table_privilege('authenticated', 'private.feedback', 'select'),
  'authenticated cannot read Feedback');
select ok(not has_table_privilege('authenticated', 'private.feedback', 'insert'),
  'authenticated cannot insert Feedback but through send_feedback');
select ok(not has_table_privilege('authenticated', 'private.feedback', 'update'),
  'authenticated cannot update Feedback');
select ok(not has_table_privilege('authenticated', 'private.feedback', 'delete'),
  'authenticated cannot delete Feedback');
select ok(not has_table_privilege('anon', 'private.feedback', 'select, insert, update, delete'),
  'anon can neither read nor write Feedback');
select ok(not has_table_privilege('service_role', 'private.feedback', 'select, insert, update, delete'),
  'service_role (an Edge Function) can neither read nor write Feedback');
select ok(not has_table_privilege('authenticated', 'private.feedback_inbox', 'select'),
  'authenticated cannot read the Feedback inbox');
select ok(not has_table_privilege('anon', 'private.feedback_inbox', 'select'),
  'anon cannot read the Feedback inbox');
select ok(not has_table_privilege('service_role', 'private.feedback_inbox', 'select'),
  'service_role cannot read the Feedback inbox');
select ok(not has_function_privilege(r, f, 'execute'),
    format('%s cannot run %s', r, f))
  from unnest(array['anon', 'authenticated', 'service_role']) as r,
       unnest(array['private.handle_feedback(bigint, integer)',
                    'private.reopen_feedback(bigint)',
                    'private.delete_feedback(bigint)',
                    'private.delete_old_feedback()']) as f;

select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select throws_ok(
  $$select public.send_feedback('problem', 'Ça plante.', false, 'web', '1.0.0', 'Firefox', '133',
      'fr', 'production')$$,
  '42501', null, 'anon cannot call send_feedback');
reset role;

select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated","is_anonymous":false}', true);
set local role authenticated;
select lives_ok(
  $$select public.send_feedback('idea', '  Un mode sombre plus sombre.  ', true, 'mobile', '2.3.1',
      'iOS', '18.2', 'fr', 'production', null, '/profile')$$,
  'a User can send Feedback');
select throws_ok(
  $$select public.send_feedback('idea', 'Coucou', true, 'mobile', '2.3.1', 'iOS', '18.2', 'fr',
      'production', 'alice@elsewhere.test')$$,
  '23514', null, 'a typed email from a User is refused');
select throws_ok(
  $$select public.send_feedback(p_sender => '00000000-0000-0000-0000-0000000000a9',
      p_kind => 'idea', p_message => 'Coucou', p_wants_reply => false, p_app => 'web',
      p_app_version => '1.0.0', p_os => 'Firefox', p_os_version => '133', p_language => 'fr',
      p_app_env => 'production')$$,
  '42883', null, 'the caller cannot name a sender');
reset role;

select results_eq(
  $$select sender, sent_as_guest, kind::text, message, wants_reply, email, app::text, app_version,
           os, os_version, screen, language::text, app_env, sent_at, handled_at, issue_number
      from private.feedback$$,
  $$values ('00000000-0000-0000-0000-00000000000a'::uuid, false, 'idea', 'Un mode sombre plus sombre.',
            true, null::text, 'mobile', '2.3.1', 'iOS', '18.2', '/profile', 'fr', 'production',
            '2026-12-20 12:00:00+00'::timestamptz, null::timestamptz, null::integer)$$,
  'the User''s Feedback is stored trimmed, sent by them, as a User, dated by the clock, with no email');

select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000a9","role":"authenticated","is_anonymous":true}', true);
set local role authenticated;
select lives_ok(
  $$select public.send_feedback('problem', 'Je ne trouve pas comment m''inscrire.', true, 'web',
      '1.4.0', 'Safari', '18.1', 'en', 'staging', 'guest@example.test', '/media/:id')$$,
  'a Guest can send Feedback, with a typed email');
reset role;

select results_eq(
  $$select sender, sent_as_guest, email, sent_at from private.feedback where kind = 'problem'$$,
  $$values ('00000000-0000-0000-0000-0000000000a9'::uuid, true, 'guest@example.test',
            '2026-12-20 12:00:00+00'::timestamptz)$$,
  'the Guest''s Feedback is sent by them, flagged as sent by a Guest, with their typed email');

set local role authenticated;
select lives_ok(
  format($$select public.send_feedback('idea', %L, true, 'web', %L, %L, %L, 'fr', %L, %L, %L)$$,
    repeat('a', 2000), repeat('1', 32), repeat('o', 40), repeat('9', 40), repeat('e', 20),
    repeat('m', 241) || '@example.test', '/' || repeat('s', 199)),
  'a 2,000-character message, a 254-character email and every context field at its maximum pass');
select throws_ok(
  $$select public.send_feedback('idea', '', false, 'web', '1.0.0', 'Firefox', '133', 'fr', 'production')$$,
  '23514', null, 'an empty message is refused');
select throws_ok(
  $$select public.send_feedback('idea', E'  \n\t ', false, 'web', '1.0.0', 'Firefox', '133', 'fr', 'production')$$,
  '23514', null, 'a whitespace-only message is refused');
select throws_ok(
  format($$select public.send_feedback('idea', %L, false, 'web', '1.0.0', 'Firefox', '133', 'fr', 'production')$$,
    repeat('a', 2001)),
  '23514', null, 'a 2,001-character message is refused');
select throws_ok(
  format($$select public.send_feedback('idea', 'Coucou', true, 'web', '1.0.0', 'Firefox', '133', 'fr', 'production', %L)$$,
    repeat('m', 242) || '@example.test'),
  '23514', null, 'a 255-character email is refused');
select throws_ok(
  $$select public.send_feedback('idea', 'Coucou', true, 'web', '1.0.0', 'Firefox', '133', 'fr', 'production', 'guest.example.test')$$,
  '23514', null, 'an email without an @ is refused');
select throws_ok(
  $$select public.send_feedback('idea', 'Coucou', true, 'web', '1.0.0', 'Firefox', '133', 'fr', 'production', 'guest@example')$$,
  '23514', null, 'an email without a dot in its domain is refused');
select throws_ok(
  $$select public.send_feedback('idea', 'Coucou', true, 'web', '1.0.0', 'Firefox', '133', 'fr', 'production', 'gu est@example.test')$$,
  '23514', null, 'an email with a space is refused');
select throws_ok(
  $$select public.send_feedback('idea', 'Coucou', false, 'web', '1.0.0', 'Firefox', '133', 'fr', 'production', 'guest@example.test')$$,
  '23514', null, 'a typed email from a Guest who wants no reply is refused');
select throws_ok(
  format($$select public.send_feedback('idea', 'Coucou', false, 'web', %L, 'Firefox', '133', 'fr', 'production')$$,
    repeat('1', 33)),
  '23514', null, 'a 33-character app version is refused');
select throws_ok(
  format($$select public.send_feedback('idea', 'Coucou', false, 'web', '1.0.0', %L, '133', 'fr', 'production')$$,
    repeat('o', 41)),
  '23514', null, 'a 41-character OS or browser is refused');
select throws_ok(
  format($$select public.send_feedback('idea', 'Coucou', false, 'web', '1.0.0', 'Firefox', %L, 'fr', 'production')$$,
    repeat('9', 41)),
  '23514', null, 'a 41-character OS or browser version is refused');
select throws_ok(
  format($$select public.send_feedback('idea', 'Coucou', false, 'web', '1.0.0', 'Firefox', '133', 'fr', %L)$$,
    repeat('e', 21)),
  '23514', null, 'a 21-character app_env is refused');
select throws_ok(
  format($$select public.send_feedback('idea', 'Coucou', false, 'web', '1.0.0', 'Firefox', '133', 'fr', 'production', null, %L)$$,
    '/' || repeat('s', 200)),
  '23514', null, 'a 201-character screen is refused');
reset role;

select * from finish();
rollback;
