begin;
select plan(12);

select ok(not has_function_privilege('anon', 'public.count_catalogue_request(text, integer)', 'execute'),
  'anon cannot count a catalogue request');
select ok(not has_function_privilege('authenticated', 'public.count_catalogue_request(text, integer)', 'execute'),
  'authenticated (a User or a Guest) cannot count a catalogue request');
select ok(has_function_privilege('service_role', 'public.count_catalogue_request(text, integer)', 'execute'),
  'service_role, the catalogue function, counts its requests');
select ok(not has_table_privilege('anon', 'private.catalogue_requests', 'select, insert, update, delete'),
  'anon can neither read nor write the request counts');
select ok(not has_table_privilege('authenticated', 'private.catalogue_requests', 'select, insert, update, delete'),
  'authenticated can neither read nor write the request counts');
select ok(not has_table_privilege('service_role', 'private.catalogue_requests', 'select, insert, update, delete'),
  'service_role reaches the counts only through count_catalogue_request');

select set_config('app.now', '2026-12-19 10:00:30+00', true);

set local role service_role;
select is(public.count_catalogue_request('203.0.113.7', 600), 1,
  'the first request from an IP in a window counts 1');
select is(public.count_catalogue_request('203.0.113.7', 600), 2,
  'the next request from the same IP in the same window counts 2');
select is(public.count_catalogue_request('198.51.100.4', 600), 1,
  'another IP has its own count');

select set_config('app.now', '2026-12-19 10:09:59+00', true);
select is(public.count_catalogue_request('203.0.113.7', 600), 3,
  'the window runs ten minutes from its start on the clock');

select set_config('app.now', '2026-12-19 10:10:00+00', true);
select is(public.count_catalogue_request('203.0.113.7', 600), 1,
  'the next window starts again from 1');
reset role;

select set_config('app.now', '2026-12-19 12:00:00+00', true);
select private.delete_old_catalogue_requests();
select is((select count(*)::integer from private.catalogue_requests), 0,
  'the cleanup deletes the windows that have ended');

select * from finish();
rollback;
