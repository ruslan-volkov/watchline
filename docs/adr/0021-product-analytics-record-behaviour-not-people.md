# Product analytics record behaviour, not people

The mobile app records product analytics with PostHog, through one seam: `track()`, whose event names and payloads are typed in `packages/client/src/analytics/events.ts`, so a renamed event breaks the build instead of splitting a funnel in two. With no `EXPO_PUBLIC_POSTHOG_KEY`, analytics does nothing, so a contributor runs the app without setting it up.

What is recorded is behaviour, never the person or what they wrote. No email, search text, note body or title name is sent: a Media goes as its `tmdb_id`, a search as its length and result count. `identify` sends the user id and Username only. The host defaults to PostHog's EU cloud (`eu.i.posthog.com`), so the data stays in the EU unless `EXPO_PUBLIC_POSTHOG_HOST` says otherwise.

Consent is opt-out: a User who never answered, or whose stored answer can't be read, is counted. Opting out records nothing, not even the opt-out itself. Development builds send to the production project, tagged `app_env: development`, so instrumentation can be checked before release and filtered out of the numbers.

**Amended (#244): the web app records analytics with `posthog-js` under the same rules.** It sends to PostHog's EU cloud, the one host its Content-Security-Policies allow. Its key and `app_env` come from `VITE_POSTHOG_KEY` and `VITE_APP_ENV`, which Deploy web writes from the GitHub environment it deploys to; a build that names no environment records nothing, so it is never counted as production. The choice is a checkbox in the account menu, kept in the browser's `localStorage`. The web sends only what `track()` records: no autocapture, page views, recordings or remote scripts. PostHog attaches the page address to every event, so the web strips its query string and fragment before sending, because `/search?q=` holds what the User typed and `/confirm?token_hash=` holds a sign-in token.

**Amended (#347): the web identifies the signed-in User like the mobile app.** `identify` sends the user id and Username, with `first_seen_at` set once, so PostHog joins the browser's earlier anonymous events to that person, and the same User is one person on both apps. Whenever the browser is signed out, including a visit that starts signed out after a session ended elsewhere, a PostHog that still holds an identified person is reset, then registers `app_env` again and opts out again for a User who turned analytics off, since `reset()` clears both. A User who opted out is never identified or reset, and PostHog is not loaded for it; turning analytics back on identifies them. Guests stay anonymous: a Guest is identified only once they sign up and confirm, which joins their trial's events to the new User.

## Considered Options

- **Opt-in consent**: the stricter default, but most people never answer, and a funnel of the few who do says little about the others.
- **A separate PostHog project for development**: clean numbers, but a second key to manage, and an event checked there is not proof it arrives in production.
