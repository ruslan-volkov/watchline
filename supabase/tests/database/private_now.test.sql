begin;
select plan(8);

select is(private.now(), now(), 'with app.now never set, it is the time of the transaction');

select set_config('app.now', '2026-12-19 10:00:00+00', true);
select is(private.now(), '2026-12-19 10:00:00+00'::timestamptz, 'a test sets the time with app.now');

set local role authenticated;
select is(private.now(), '2026-12-19 10:00:00+00'::timestamptz, 'a policy running as the caller reads the same time');
reset role;

select set_config('app.now', '', true);
select is(private.now(), now(), 'an app.now left empty is the time of the transaction');

select set_config('app.now', 'tomorrowish', true);
select throws_ok('select private.now()', '22007', null, 'an app.now that is no time raises');

select ok(not has_function_privilege('anon', 'private.now()', 'execute'), 'anon may not run it');
select ok(has_function_privilege('authenticated', 'private.now()', 'execute'), 'authenticated may run it');
select ok(has_function_privilege('service_role', 'private.now()', 'execute'), 'service_role may run it');

select * from finish();
rollback;
