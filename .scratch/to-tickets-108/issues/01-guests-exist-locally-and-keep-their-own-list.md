# 01: Guests exist locally and keep their own list

**What to build:** A Guest (a Supabase anonymous user, ADR 0007) can be created on the local stack and keeps their own list exactly as a User does: Track, change Status, Mark and Unmark (Cascade included), rate, update and remove their own Watch Entries. This ticket lays the ground the refusals build on: anonymous sign-ins are switched on locally, `is_guest()` reads the `is_anonymous` claim of the JWT, and pgTAP can run as a Guest. It also writes ADR 0007's Guest rule into the database-migrations skill so later migrations follow it.

Part of #108.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Anonymous sign-ins are enabled in the local Supabase config only; the hosted projects are left untouched (they're switched on by hand later).
- [ ] `is_guest()` exists, reads the `is_anonymous` JWT claim, and lives in the `private` schema (a policy-only helper, not an RPC endpoint), per the database-migrations skill.
- [ ] pgTAP can act as an anonymous JWT, reusable by the refusal tickets.
- [ ] pgTAP, run as a Guest: Track, change Status, Mark and Unmark (Cascade included), rate, update and remove their own Watch Entries all succeed (`track_media`, `set_status`, `mark_episodes`, `unmark_episodes`, `update_entry`, `remove_entry`).
- [ ] The Permissions section of the database-migrations skill states the rule: every new table or `security definer` function outside the Guest's scope needs a Guest refusal and a pgTAP test for it.
- [ ] Nothing runs against the hosted Supabase projects.
