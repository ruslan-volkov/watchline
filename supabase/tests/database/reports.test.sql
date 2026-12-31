begin;
select plan(20);

insert into auth.users (id, email, is_anonymous) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@test.local', false),
  ('00000000-0000-0000-0000-00000000000b', 'bob@test.local', false),
  ('00000000-0000-0000-0000-00000000000c', 'carol@test.local', false),
  ('00000000-0000-0000-0000-0000000000a9', null, true);
update public.profiles set username = 'alice' where id = '00000000-0000-0000-0000-00000000000a';
update public.profiles set username = 'bob' where id = '00000000-0000-0000-0000-00000000000b';
update public.profiles set username = 'carol' where id = '00000000-0000-0000-0000-00000000000c';

insert into public.friendships (user_id, friend_id, status) values
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b', 'accepted');
insert into public.media (id, tmdb_id, media_type, title) values
  ('11111111-1111-1111-1111-111111111111', 1, 'tv', 'Premier'),
  ('22222222-2222-2222-2222-222222222222', 2, 'tv', 'Deuxième'),
  ('33333333-3333-3333-3333-333333333333', 3, 'tv', 'Troisième'),
  ('44444444-4444-4444-4444-444444444444', 4, 'tv', 'Quatrième');
insert into public.recommendations (sender_id, recipient_id, media_id, message, created_at) values
  ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000a',
   '22222222-2222-2222-2222-222222222222', 'Deuxième message', '2026-12-02 12:00:00+00'),
  ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000a',
   '11111111-1111-1111-1111-111111111111', 'Premier message', '2026-12-01 12:00:00+00'),
  ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000a',
   '33333333-3333-3333-3333-333333333333', null, '2026-12-03 12:00:00+00'),
  ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000c',
   '11111111-1111-1111-1111-111111111111', 'Pour carol', '2026-12-01 12:00:00+00'),
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b',
   '44444444-4444-4444-4444-444444444444', 'D''alice', '2026-12-01 12:00:00+00');

select set_config('app.now', '2026-12-20 12:00:00+00', true);
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated","is_anonymous":false}', true);
set local role authenticated;
select lives_ok(
  $$ select public.send_report('00000000-0000-0000-0000-00000000000b', 'harassment',
       E'  Il m''envoie des insultes.\n') $$,
  'a User reports a Friend');
select lives_ok(
  $$ select public.send_report('00000000-0000-0000-0000-00000000000c', 'spam', '   ') $$,
  'a User reports someone who is not a Friend, with a blank explanation');
select throws_ok(
  $$ select * from private.reports $$, '42501', null, 'the reporter cannot read Reports');
select throws_ok(
  $$ select * from private.report_inbox $$, '42501', null, 'nor the maintainer''s queue');
select throws_ok(
  $$ select private.handle_report(1) $$, '42501', null, 'nor mark a Report handled');
select throws_ok(
  $$ select private.delete_report(1) $$, '42501', null, 'nor delete one');
select throws_ok(
  $$ select public.send_report('00000000-0000-0000-0000-00000000000b', 'other', repeat('x', 501)) $$,
  '23514', null, 'an explanation over 500 characters is refused');
select lives_ok(
  $$ select public.send_report('00000000-0000-0000-0000-00000000000b', 'other', repeat('é', 500)) $$,
  'an explanation of 500 characters passes');
select throws_ok(
  $$ select public.send_report('00000000-0000-0000-0000-00000000000a', 'spam') $$,
  '23514', null, 'a User cannot report themselves');
select throws_ok(
  $$ select public.send_report('00000000-0000-0000-0000-0000000000ff', 'spam') $$,
  'P0002', 'reported_user_not_found', 'a User cannot report someone who doesn''t exist');
select throws_ok(
  $$ select public.send_report('00000000-0000-0000-0000-0000000000a9', 'spam') $$,
  '42501', 'guest_not_allowed', 'a Guest cannot be reported');
reset role;

select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated","is_anonymous":false}', true);
set local role authenticated;
select throws_ok(
  $$ select * from private.reports $$, '42501', null, 'the reported User cannot read Reports');
reset role;

select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000a9","role":"authenticated","is_anonymous":true}', true);
set local role authenticated;
select throws_ok(
  $$ select public.send_report('00000000-0000-0000-0000-00000000000b', 'spam') $$,
  '42501', 'guest_not_allowed', 'a Guest cannot report');
reset role;

select is((select count(*)::int from private.reports where reporter = '00000000-0000-0000-0000-0000000000a9'),
  0, 'the Guest''s Report is not stored');

update public.profiles set username = 'bobby' where id = '00000000-0000-0000-0000-00000000000b';
delete from public.recommendations where sender_id = '00000000-0000-0000-0000-00000000000b';

select results_eq(
  $$ select reporter, reported, reason, explanation, sent_at
       from private.reports where reason = 'harassment' $$,
  $$ values ('00000000-0000-0000-0000-00000000000a'::uuid, '00000000-0000-0000-0000-00000000000b'::uuid,
             'harassment'::public.report_reason, 'Il m''envoie des insultes.'::text,
             '2026-12-20 12:00:00+00'::timestamptz) $$,
  'the Report holds who reports, who is reported, the reason, the trimmed explanation and the date');
select is(
  (select reported_username from private.reports where reason = 'harassment'), 'bob',
  'the reported User''s Username is copied when the Report is sent, and kept when it changes');
select is(
  (select recommendation_messages from private.reports where reason = 'harassment'),
  array['Premier message', 'Deuxième message'],
  'the messages of the Recommendations they sent the reporter are copied, oldest first, and kept when deleted');
select results_eq(
  $$ select explanation, recommendation_messages from private.reports where reason = 'spam' $$,
  $$ values (null::text, '{}'::text[]) $$,
  'a blank explanation is stored as none, and someone who sent the reporter nothing has no messages');
select is(
  (select reported_username_now from private.report_inbox where reason = 'harassment'), 'bobby',
  'the queue shows the reported User''s current Username next to the copied one');
select is(
  (select handled_at from private.reports where reason = 'harassment'), null,
  'a new Report is unhandled');

select * from finish();
rollback;
