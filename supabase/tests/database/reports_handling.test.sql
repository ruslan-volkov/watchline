begin;
select plan(15);

insert into auth.users (id, email, is_anonymous) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@test.local', false),
  ('00000000-0000-0000-0000-00000000000b', 'bob@test.local', false),
  ('00000000-0000-0000-0000-00000000000c', 'carol@test.local', false),
  ('00000000-0000-0000-0000-00000000000d', 'dave@test.local', false),
  ('00000000-0000-0000-0000-00000000000e', 'erin@test.local', false);

create function pg_temp.report_at(p_reporter uuid, p_reported uuid, p_at timestamptz,
                                  p_reason public.report_reason, p_explanation text)
returns void
language plpgsql
as $$
begin
  perform set_config('app.now', p_at::text, true);
  perform set_config('request.jwt.claims',
    json_build_object('sub', p_reporter, 'role', 'authenticated', 'is_anonymous', false)::text, true);
  set local role authenticated;
  perform public.send_report(p_reported, p_reason, p_explanation);
  reset role;
end;
$$;

select pg_temp.report_at('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b',
  '2026-12-19 12:00:00+00', 'spam', 'Hier');
select pg_temp.report_at('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b',
  '2026-12-20 12:00:00+00', 'spam', 'Envoi ' || n)
  from generate_series(1, 4) as n;

select set_config('app.now', '2026-12-20 12:00:00+00', true);
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated","is_anonymous":false}', true);
set local role authenticated;
select lives_ok(
  $$ select public.send_report('00000000-0000-0000-0000-00000000000c', 'spam', 'Envoi 5') $$,
  'an account''s 5th Report in 24 hours passes (the one from exactly 24 hours ago doesn''t count)');
select throws_ok(
  $$ select public.send_report('00000000-0000-0000-0000-00000000000c', 'spam', 'Envoi 6') $$,
  'WL429', 'report_limit_reached', 'an account''s 6th Report in 24 hours is refused');
reset role;

select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated","is_anonymous":false}', true);
set local role authenticated;
select lives_ok(
  $$ select public.send_report('00000000-0000-0000-0000-00000000000a', 'harassment', 'Bob') $$,
  'another account''s Reports are counted apart');
reset role;

select pg_temp.report_at('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000d',
  '2025-12-20 11:00:00+00', 'other', 'Plus de 12 mois, traité');
select pg_temp.report_at('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000d',
  '2025-12-20 11:30:00+00', 'other', 'Plus de 12 mois');
select pg_temp.report_at('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000d',
  '2025-12-20 13:00:00+00', 'other', 'Moins de 12 mois, traité');
select pg_temp.report_at('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000d',
  '2025-12-20 14:00:00+00', 'other', 'Moins de 12 mois');
select private.handle_report((select id from private.reports where explanation = 'Plus de 12 mois, traité'));
select private.handle_report((select id from private.reports where explanation = 'Moins de 12 mois, traité'));

select set_config('app.now', '2026-12-20 12:00:00+00', true);
select is(
  (select explanation from private.report_inbox limit 1), 'Bob',
  'the queue lists unhandled Reports first, newest first');
select is(
  (select array_agg(explanation) from (
     select explanation from private.report_inbox where handled_at is not null) h),
  array['Moins de 12 mois, traité', 'Plus de 12 mois, traité'],
  'and handled Reports after them');

select is(private.delete_old_reports(), 2,
  'the daily clean-up deletes the Reports sent more than 12 months ago, handled or not');
select is(
  (select array_agg(explanation order by sent_at) from private.reports
    where reporter = '00000000-0000-0000-0000-00000000000c'),
  array['Moins de 12 mois, traité', 'Moins de 12 mois'],
  'and keeps the younger ones');
select ok(
  exists (select 1 from cron.job where jobname = 'watchline-delete-old-reports'
                                   and command = 'select private.delete_old_reports()'),
  'the clean-up runs daily from pg_cron');

select throws_ok(
  $$ select private.handle_report(-1) $$, 'P0002', null, 'handling an unknown Report raises');
select private.delete_report((select id from private.reports where explanation = 'Moins de 12 mois'));
select is(
  (select count(*)::int from private.reports where explanation = 'Moins de 12 mois'), 0,
  'the maintainer deletes a Report');
select throws_ok(
  $$ select private.delete_report(-1) $$, 'P0002', null, 'deleting an unknown Report raises');

delete from auth.users where id = '00000000-0000-0000-0000-00000000000d';
select is(
  (select count(*)::int from private.reports where reporter = '00000000-0000-0000-0000-00000000000c'), 0,
  'deleting the reported account deletes the Reports about it');
delete from auth.users where id = '00000000-0000-0000-0000-00000000000b';
select is(
  (select count(*)::int from private.reports where '00000000-0000-0000-0000-00000000000b' in (reporter, reported)), 0,
  'deleting the reporter''s account deletes their Reports, and those about them');

select vault.create_secret('staging', 'app_env');
select vault.create_secret('phc_test_key', 'posthog_project_key');
select pg_temp.report_at('00000000-0000-0000-0000-00000000000e', '00000000-0000-0000-0000-00000000000a',
  '2026-12-20 12:00:00+00', 'impersonation', 'Se fait passer pour moi');
select results_eq(
  $$ select convert_from(body, 'UTF8')::jsonb #>> '{distinct_id}',
            convert_from(body, 'UTF8')::jsonb -> 'properties'
       from net.http_request_queue
      where url = 'https://eu.i.posthog.com/i/v0/e/'
        and convert_from(body, 'UTF8')::jsonb #>> '{event}' = 'report_sent' $$,
  $$ values ('watchline-database'::text,
             '{"reason": "impersonation", "app_env": "staging", "$process_person_profile": false}'::jsonb) $$,
  'each Report sends PostHog one report_sent event with the reason, nothing about either person or the explanation');
select is(
  (select count(*)::int from private.reports where reporter = '00000000-0000-0000-0000-00000000000e'), 1,
  'the Report is stored alongside its event');

select * from finish();
rollback;
