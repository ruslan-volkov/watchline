# Guests try Watchline through Supabase anonymous sign-ins

A **Guest** can try Watchline on the web without signing up: they track Media and mark episodes on their own list, then sign up to keep it. The Guest is an anonymous Supabase user, created on the first write (usually the first Track). Their **Watch Entries** go through the same rules in the database as a **User**'s, and signing up attaches an email to that same account, so nothing is migrated. What a Guest may not do (Friends, Recommendations, Nudges, Profile, NAS, push) is refused by restrictive RLS policies keyed on the `is_anonymous` claim, not by the client.

## Considered Options

- **A trial stored in the browser, imported at sign-up**: no accounts on our side, but it would rebuild in the client the rules moved into the database by #86 (statuses, Cascade), and an import step would have to replay them.

## Consequences

- Every new table or `security definer` function outside the Guest's scope needs a Guest refusal and a pgTAP test. With no restrictive policy, a Guest gets everything an authenticated User gets.
- **Amended (#421): a Guest may send Feedback.** `public.send_feedback` (`0061`) has no Guest refusal: a Guest is the person most likely to be stuck, and what stops them signing up is what the maintainer most needs to hear. Their sends share a cap of 100 per rolling 24 hours, on top of the 5 per account everyone has, and they alone may type an email for the reply.
- An Edge Function that writes as `service_role` bypasses those policies, so it refuses a Guest itself (ADR 0020).
- A Guest stays a Guest until their email is confirmed. The confirmation link must lead back to the web, in the browser that holds the trial (#93).
- Signing up with the email of an existing User is refused: the Guest is offered sign-in, and the trial is dropped. Merging is not supported.
- Guests inactive for 30 days are deleted with their data, silently, by a daily pg_cron job (`0043`). Catalogue rows they caused remain. Activity is the latest of the sign-in, the account's creation, a session refresh and a write to a Watch Entry, so a Guest who only comes back to read their list is kept: the access token lasts an hour, and opening the app with an expired one refreshes the session. A visible tab that stays open keeps a Guest too. The refresh is read from GoTrue's `auth.sessions`, which is not a public API, so a Supabase upgrade that renames its columns breaks the cleanup's pgTAP test. `watch_entries.last_activity_at` is not the measure: it ignores Ratings, notes and Paused.
- No CAPTCHA: Supabase's CAPTCHA covers every auth endpoint of the project, mobile sign-in included. Abuse is bounded by the 30-per-hour IP limit, the creation on first write and the cleanup. Turnstile is added if measurements show abusive Guest creation or Catalogue growth. The measurements are `private.guests_created_per_day(n)` and `private.guest_only_catalogue()` (`0052`), read on production in the SQL editor once a week. The threshold is either of: more than 150 Guests created on one day (one IP at the 30-per-hour limit makes 720); or more than 1,000 Media tracked only by Guests, each of which the nightly sync refreshes for nobody who can sign in again. Untracked Media, which the cleanup leaves, are read next to them but trigger nothing alone: Users' Untracks leave them too.
- Web only for now; nothing in the mechanism prevents the mobile app from offering it later.
