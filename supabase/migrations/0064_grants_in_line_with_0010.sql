-- 0010 lists what `authenticated` may do on each table, mirroring its RLS policies. Later
-- migrations took everything else away from the tables they touched (0015, 0023, 0031).
-- profiles, friendships, push_tokens and nas_webhook_tokens (0013) only ever had grants
-- added. This revokes what those lists leave out, so the files say what the API can do.
--
-- What stays is what the app uses:
-- - profiles: select, insert, update. Rows go with the account, never through the API.
-- - friendships: select, insert, delete, and update on `status` alone (0019).
-- - push_tokens and nas_webhook_tokens: select, insert, delete. Their upserts ignore
--   duplicates (`on conflict do nothing`), in the builds already in the stores too, and
--   that needs no update. register_push_token (0054) updates as its owner.
--
-- Rejected: `revoke all` followed by the same grants again. It ends in the same place, but
-- restates rights this doesn't change. service_role is left as it is.

revoke truncate, references, trigger, maintain
  on public.profiles, public.friendships, public.push_tokens, public.nas_webhook_tokens
  from authenticated;
revoke delete on public.profiles from authenticated;
revoke update on public.push_tokens, public.nas_webhook_tokens from authenticated;
