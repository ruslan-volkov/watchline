# Guests try Watchline through Supabase anonymous sign-ins

A **Guest** can try Watchline on the web without signing up: they track Media and mark episodes on their own list, then sign up to keep it. The Guest is an anonymous Supabase user, created on the first write (usually the first Track). Their **Watch Entries** go through the same rules in the database as a **User**'s, and signing up attaches an email to that same account, so nothing is migrated. What a Guest may not do (Friends, Recommendations, Nudges, Profile, NAS, push) is refused by restrictive RLS policies keyed on the `is_anonymous` claim, not by the client.

## Considered Options

- **A trial stored in the browser, imported at sign-up**: no accounts on our side, but it would rebuild in the client the rules moved into the database by #86 (statuses, Cascade), and an import step would have to replay them.

## Consequences

- Every new table or `security definer` function outside the Guest's scope needs a Guest refusal and a pgTAP test. With no restrictive policy, a Guest gets everything an authenticated User gets.
- A Guest stays a Guest until their email is confirmed. The confirmation link must lead back to the web, in the browser that holds the trial (#93).
- Signing up with the email of an existing User is refused: the Guest is offered sign-in, and the trial is dropped. Merging is not supported.
- Guests inactive for 30 days are deleted with their data, silently. Catalogue rows they caused remain.
- No CAPTCHA: Supabase's CAPTCHA covers every auth endpoint of the project, mobile sign-in included. Abuse is bounded by the 30-per-hour IP limit, the creation on first write and the cleanup. Turnstile is added if measurements show abusive Guest creation or Catalogue growth.
- Web only for now; nothing in the mechanism prevents the mobile app from offering it later.
