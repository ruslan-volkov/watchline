# 04: Guests can't set a Profile, save NAS settings or get push

**What to build:** A Guest can't set a Username or Avatar, can't save NAS settings, and can't register a push token. They also never receive a push: the `security definer` functions that pick who gets Notifications and who is due a Daily Digest leave Guests out explicitly, rather than relying on a Guest having no device. Table refusals are restrictive policies keyed on `is_guest()`; the existing policies don't change.

Part of #108.

**Blocked by:** 01 (Guests exist locally and keep their own list)

**Status:** ready-for-agent

- [ ] A Guest is refused setting a Username (writes to `profiles`).
- [ ] A Guest is refused uploading, replacing or deleting an Avatar in the avatars storage bucket.
- [ ] A Guest is refused saving NAS settings.
- [ ] A Guest is refused registering a push token.
- [ ] `push_recipients` never returns a Guest, for any Notification kind.
- [ ] `digest_due_users` never returns a Guest, so the Daily Digest does no work for them.
- [ ] pgTAP: one test per refusal and exclusion above, run as an anonymous JWT where it applies.
- [ ] Nothing runs against the hosted Supabase projects.
