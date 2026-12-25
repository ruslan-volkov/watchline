begin;
select plan(11);

insert into auth.users (id, email, is_anonymous) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@test.local', false),
  ('00000000-0000-0000-0000-00000000000b', 'bob@test.local', false),
  ('00000000-0000-0000-0000-0000000000a9', null, true),
  ('00000000-0000-0000-0000-0000000000aa', null, true);

insert into auth.users (id, is_anonymous)
  select ('00000000-0000-0000-0000-0000000001' || lpad(n::text, 2, '0'))::uuid, true
    from generate_series(1, 19) as n;

select set_config('app.now', '2026-12-19 12:00:00+00', true);
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated","is_anonymous":false}', true);
set local role authenticated;
select public.send_feedback('idea', 'Hier.', false, 'mobile', '2.3.1', 'iOS', '18.2', 'fr', 'production');
reset role;

select set_config('app.now', '2026-12-20 12:00:00+00', true);
do $$
declare
  n integer;
begin
  for n in 1..19 loop
    perform set_config('request.jwt.claims',
      format('{"sub":"00000000-0000-0000-0000-0000000001%s","role":"authenticated","is_anonymous":true}',
             lpad(n::text, 2, '0')), true);
    set local role authenticated;
    perform public.send_feedback('problem', 'Ça ne marche pas.', false, 'web', '1.0.0', 'Firefox',
                                 '133', 'fr', 'production')
      from generate_series(1, 5);
    reset role;
  end loop;
end;
$$;

select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated","is_anonymous":false}', true);
set local role authenticated;
select public.send_feedback('idea', 'Envoi ' || n, false, 'mobile', '2.3.1', 'iOS', '18.2', 'fr',
                            'production')
  from generate_series(1, 4) as n;
select lives_ok(
  $$select public.send_feedback('idea', 'Envoi 5', false, 'mobile', '2.3.1', 'iOS', '18.2', 'fr', 'production')$$,
  'an account''s 5th send in 24 hours passes (the one from exactly 24 hours ago doesn''t count)');
select throws_ok(
  $$select public.send_feedback('idea', 'Envoi 6', false, 'mobile', '2.3.1', 'iOS', '18.2', 'fr', 'production')$$,
  'WL429', 'feedback_limit_reached', 'an account''s 6th send in 24 hours is refused');
reset role;

select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000a9","role":"authenticated","is_anonymous":true}', true);
set local role authenticated;
select public.send_feedback('problem', 'Invité ' || n, false, 'web', '1.4.0', 'Safari', '18.1', 'en',
                            'production')
  from generate_series(1, 4) as n;
select lives_ok(
  $$select public.send_feedback('problem', 'Invité 5', false, 'web', '1.4.0', 'Safari', '18.1', 'en', 'production')$$,
  'the 100th Feedback sent as a Guest in 24 hours passes');
reset role;

select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000aa","role":"authenticated","is_anonymous":true}', true);
set local role authenticated;
select throws_ok(
  $$select public.send_feedback('problem', 'Invité 101', false, 'web', '1.4.0', 'Safari', '18.1', 'en', 'production')$$,
  'WL429', 'feedback_limit_reached',
  'the 101st Feedback sent as a Guest is refused, from a Guest who sent none');
reset role;

select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated","is_anonymous":false}', true);
set local role authenticated;
select lives_ok(
  $$select public.send_feedback('idea', 'Moi aussi.', false, 'web', '1.4.0', 'Chrome', '131', 'en', 'production')$$,
  'a User still sends once the Guest cap is reached');
reset role;

select is((select count(*)::integer from private.feedback where sent_as_guest), 100,
  'the refused sends stored nothing');

select set_config('app.now', '2026-12-21 11:59:59+00', true);
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated","is_anonymous":false}', true);
set local role authenticated;
select throws_ok(
  $$select public.send_feedback('idea', 'Encore', false, 'mobile', '2.3.1', 'iOS', '18.2', 'fr', 'production')$$,
  'WL429', 'feedback_limit_reached', 'the account is still refused one second short of 24 hours');
reset role;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000aa","role":"authenticated","is_anonymous":true}', true);
set local role authenticated;
select throws_ok(
  $$select public.send_feedback('problem', 'Encore', false, 'web', '1.4.0', 'Safari', '18.1', 'en', 'production')$$,
  'WL429', 'feedback_limit_reached', 'Guests are still refused one second short of 24 hours');
reset role;

select set_config('app.now', '2026-12-21 12:00:00+00', true);
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated","is_anonymous":false}', true);
set local role authenticated;
select lives_ok(
  $$select public.send_feedback('idea', 'Encore', false, 'mobile', '2.3.1', 'iOS', '18.2', 'fr', 'production')$$,
  'the account sends again 24 hours after its sends');
reset role;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000aa","role":"authenticated","is_anonymous":true}', true);
set local role authenticated;
select lives_ok(
  $$select public.send_feedback('problem', 'Encore', false, 'web', '1.4.0', 'Safari', '18.1', 'en', 'production')$$,
  'Guests send again 24 hours after the cap was reached');
reset role;

select is(
  (select count(*)::integer from private.feedback where sent_at = '2026-12-21 12:00:00+00'), 2,
  'both sends after the window rolled on were stored');

select * from finish();
rollback;
