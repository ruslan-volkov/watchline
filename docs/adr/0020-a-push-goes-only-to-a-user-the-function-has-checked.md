# A push goes only to a User the function has checked

An Edge Function that sends a Notification reads its caller from the session token, never from the request body. It sends only to a User named by a row it has just checked: a pending or accepted friendship, or an accepted Friend. No endpoint can therefore be used to push to an arbitrary User. **Recommendation** and **Nudge** rows are written by `recommend-media` itself, not by the app, so the friendship check and the Nudge limits cannot be skipped by writing the row directly, or replayed into repeated pushes.

These functions write as `service_role`, which bypasses the restrictive RLS policies that refuse a **Guest** (ADR 0007). So each one refuses a Guest itself, by `is_anonymous` on the auth user, before it reads the body or touches the database.

What a sender learns is limited too. A Nudge on a Recommendation the recipient marked « Pas pour moi » is dropped silently, with the same answer as a delivered one. Recommending the same Media again to a Friend who already has it changes nothing and pushes nothing; the Nudge, which has a rate limit, is how a sender comes back to it.
