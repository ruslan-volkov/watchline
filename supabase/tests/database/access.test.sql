begin;
select plan(3);

set local search_path = extensions;

create temp table expected_access (object text primary key, access text not null);

insert into expected_access values
  ('table public.blocks', 'authenticated: DELETE, INSERT, SELECT'),
  ('table public.episode_progress', 'authenticated: SELECT'),
  ('table public.episodes', 'authenticated: SELECT'),
  ('table public.friendships', 'authenticated: DELETE, INSERT, SELECT, UPDATE (status)'),
  ('table public.media', 'authenticated: SELECT'),
  ('table public.nas_settings', 'authenticated: DELETE, INSERT, SELECT, UPDATE (quality_profile_id, root_folder_path, service, url, user_id)'),
  ('table public.nas_webhook_tokens', 'authenticated: DELETE, INSERT, SELECT'),
  ('table public.profiles', 'authenticated: INSERT, SELECT, UPDATE'),
  ('table public.push_tokens', 'authenticated: DELETE, INSERT, SELECT'),
  ('table public.recommendation_inbox', 'authenticated: SELECT, UPDATE (dismissed_at, seen_at)'),
  ('table public.recommendations', 'authenticated: SELECT, UPDATE (added_at)'),
  ('table public.seasons', 'authenticated: SELECT'),
  ('table public.watch_entries', 'authenticated: SELECT'),
  ('table public.watch_entry_notes', 'authenticated: INSERT, SELECT, UPDATE'),

  ('table private.analytics_erasures', 'nobody'),
  ('table private.catalogue_requests', 'nobody'),
  ('table private.feedback', 'nobody'),
  ('table private.guest_conversions', 'nobody'),
  ('table private.guest_creations', 'nobody'),
  ('table private.inactivity_warnings', 'nobody'),
  ('table private.reports', 'nobody'),
  ('table private.scheduled_requests', 'nobody'),
  ('view private.feedback_inbox', 'nobody'),
  ('view private.report_inbox', 'nobody'),

  ('function public.blocked_profiles()', 'authenticated: EXECUTE'),
  ('function public.friends_watching()', 'authenticated: EXECUTE'),
  ('function public.mark_episodes(uuid,jsonb)', 'authenticated: EXECUTE'),
  ('function public.register_push_token(text,text)', 'authenticated: EXECUTE'),
  ('function public.remove_entry(uuid)', 'authenticated: EXECUTE'),
  ('function public.search_profiles(text)', 'authenticated: EXECUTE'),
  ('function public.send_feedback(public.feedback_kind,text,boolean,public.feedback_app,text,text,text,public.app_language,text,text,text)', 'authenticated: EXECUTE'),
  ('function public.send_friend_request(uuid)', 'authenticated: EXECUTE'),
  ('function public.send_report(uuid,public.report_reason,text)', 'authenticated: EXECUTE'),
  ('function public.set_status(uuid,public.watch_status)', 'authenticated: EXECUTE'),
  ('function public.timeline_items()', 'authenticated: EXECUTE'),
  ('function public.track_media(uuid,public.watch_status)', 'authenticated: EXECUTE'),
  ('function public.unmark_episodes(uuid,jsonb)', 'authenticated: EXECUTE'),
  ('function public.update_entry(uuid,jsonb)', 'authenticated: EXECUTE'),

  ('function public.apply_media_snapshot(jsonb)', 'nobody'),
  ('function public.complete_analytics_erasures(uuid[])', 'nobody'),
  ('function public.count_catalogue_request(text,integer)', 'nobody'),
  ('function public.create_recommendation_inbox()', 'nobody'),
  ('function public.digest_due_users(uuid,integer)', 'nobody'),
  ('function public.digest_items(uuid[])', 'nobody'),
  ('function public.due_media(text)', 'nobody'),
  ('function public.forget_push_tokens(text[])', 'nobody'),
  ('function public.handle_new_user()', 'nobody'),
  ('function public.push_recipients(uuid[],public.notification_kind)', 'nobody'),
  ('function public.inactive_users_due_erasure(integer)', 'nobody'),
  ('function public.inactive_users_to_warn(integer,text[])', 'nobody'),
  ('function public.queue_analytics_erasure(uuid)', 'nobody'),
  ('function public.queued_analytics_erasures(integer)', 'nobody'),
  ('function public.record_media_sync_failure(integer,public.media_type,text)', 'nobody'),
  ('function public.record_inactivity_warning(uuid,date)', 'nobody'),
  ('function public.reject_analytics_erasures(uuid[])', 'nobody'),
  ('function public.set_updated_at()', 'PUBLIC: EXECUTE; anon: EXECUTE; authenticated: EXECUTE'),

  ('function private.all_episodes_marked(uuid,uuid)', 'authenticated: EXECUTE'),
  ('function private.are_friends(uuid,uuid)', 'authenticated: EXECUTE'),
  ('function private.blocked_between(uuid,uuid)', 'authenticated: EXECUTE'),
  ('function private.entry_result(uuid,public.watch_status)', 'authenticated: EXECUTE'),
  ('function private.episode_list(jsonb)', 'authenticated: EXECUTE'),
  ('function private.episode_refs(jsonb)', 'authenticated: EXECUTE'),
  ('function private.has_friend_link(uuid,uuid)', 'authenticated: EXECUTE'),
  ('function private.is_guest()', 'authenticated: EXECUTE'),
  ('function private.is_guest_account(uuid)', 'authenticated: EXECUTE'),
  ('function private.now()', 'authenticated: EXECUTE'),
  ('function private.timeline_items(uuid)', 'authenticated: EXECUTE'),
  ('function private.today(uuid)', 'authenticated: EXECUTE'),

  ('function private.call_edge_function(text,text,jsonb,integer)', 'nobody'),
  ('function private.count_guest_creation()', 'nobody'),
  ('function private.database_daily_properties()', 'nobody'),
  ('function private.delete_feedback(bigint)', 'nobody'),
  ('function private.delete_report(bigint)', 'nobody'),
  ('function private.delete_inactive_guests()', 'nobody'),
  ('function private.delete_old_catalogue_requests()', 'nobody'),
  ('function private.delete_old_feedback()', 'nobody'),
  ('function private.delete_old_reports()', 'nobody'),
  ('function private.end_blocked_friendship()', 'nobody'),
  ('function private.guest_only_catalogue()', 'nobody'),
  ('function private.guests_created_per_day(integer)', 'nobody'),
  ('function private.handle_feedback(bigint,integer)', 'nobody'),
  ('function private.handle_report(bigint)', 'nobody'),
  ('function private.last_activity(uuid)', 'nobody'),
  ('function private.marks_move_last_activity()', 'nobody'),
  ('function private.record_guest_conversion()', 'nobody'),
  ('function private.reopen_feedback(bigint)', 'nobody'),
  ('function private.scheduled_job_failures()', 'nobody'),
  ('function private.send_database_daily()', 'nobody'),
  ('function private.send_posthog_event(text,jsonb)', 'nobody'),
  ('function private.send_scheduled_job_failures()', 'nobody'),
  ('function private.status_moves_last_activity()', 'nobody');

create temp table actual_access as
with relations as (
  select c.oid, c.relowner as owner, c.relacl,
         case c.relkind when 'v' then 'view ' when 'm' then 'materialized view '
                        when 'f' then 'foreign table ' else 'table ' end || c.oid::regclass as object
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
   where n.nspname in ('public', 'private')
     and c.relkind in ('r', 'p', 'v', 'm', 'f')
), functions as (
  select p.proowner as owner, p.proacl, 'function ' || p.oid::regprocedure as object
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'private')
), objects as (
  select object, owner from relations
  union all
  select object, owner from functions
), grants as (
  select r.object, a.grantee, a.privilege_type as privilege
    from relations r, aclexplode(r.relacl) a
  union all
  select r.object, a.grantee,
         a.privilege_type || ' (' || string_agg(t.attname, ', ' order by t.attname) || ')'
    from relations r
    join pg_attribute t on t.attrelid = r.oid and not t.attisdropped
    cross join aclexplode(t.attacl) a
   group by r.object, a.grantee, a.privilege_type
  union all
  select f.object, a.grantee, a.privilege_type
    from functions f, aclexplode(coalesce(f.proacl, acldefault('f', f.owner))) a
), access_by_role as (
  select o.object,
         case g.grantee when 0 then 'PUBLIC' else g.grantee::regrole::text end as role,
         string_agg(g.privilege, ', ' order by g.privilege) as privileges
    from objects o
    join grants g on g.object = o.object
   where g.grantee not in (o.owner, 'service_role'::regrole)
   group by o.object, g.grantee
)
select o.object,
       coalesce(string_agg(r.role || ': ' || r.privileges, '; ' order by r.role collate "C"), 'nobody') as access
  from objects o
  left join access_by_role r on r.object = o.object
 group by o.object;

select ok(
  (select count(distinct a.grantee) = 2
     from pg_default_acl d, aclexplode(d.defaclacl) a
    where d.defaclnamespace = 'public'::regnamespace
      and d.defaclrole = 'postgres'::regrole
      and (d.defaclobjtype, a.grantee, a.privilege_type) in (
        ('r', 'authenticated'::regrole, 'INSERT'),
        ('f', 'anon'::regrole, 'EXECUTE'))),
  'the database was built on the hosted default privileges in supabase/roles.sql (if not, replay it with supabase db reset, after checking nobody else is using the shared stack)'
);

select is(
  (select coalesce(string_agg(
            case
              when e.object is null then format(
                E'\n%s\n    is new: the database gives it to "%s".\n    Decide who may use it, make its migration revoke all and grant only that, then add it to expected_access in access.test.sql.',
                object, a.access)
              when a.object is null then format(
                E'\n%s\n    is gone from the database: delete its line from expected_access in access.test.sql.',
                object)
              else format(
                E'\n%s\n    should give "%s" but gives "%s".\n    Fix the grants in a migration, or change expected_access in access.test.sql if the new access is intended.',
                object, e.access, a.access)
            end, '' order by object), '')
     from expected_access e
     full join actual_access a using (object)
    where e.access is distinct from a.access),
  '',
  'every table, view and function in public and private is open to exactly who expected_access says'
);

select is(
  (select coalesce(string_agg(c.oid::regclass::text, ', ' order by c.oid::regclass::text), '')
     from pg_class c
     join pg_namespace n on n.oid = c.relnamespace
    where n.nspname in ('public', 'private')
      and c.relkind in ('r', 'p')
      and not c.relrowsecurity),
  '',
  'every table in public and private has row level security enabled'
);

select * from finish();
rollback;
