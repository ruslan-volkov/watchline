# Product analytics record behaviour, not people

The mobile app records product analytics with PostHog, through one seam: `track()`, whose event names and payloads are typed in `packages/client/src/analytics/events.ts`, so a renamed event breaks the build instead of splitting a funnel in two. With no `EXPO_PUBLIC_POSTHOG_KEY`, analytics does nothing, so a contributor runs the app without setting it up.

What is recorded is behaviour, never the person or what they wrote. No email, search text, note body or title name is sent: a Media goes as its `tmdb_id`, a search as its length and result count. `identify` sends the user id and Username only. The host defaults to PostHog's EU cloud (`eu.i.posthog.com`), so the data stays in the EU unless `EXPO_PUBLIC_POSTHOG_HOST` says otherwise.

Consent is opt-out: a User who never answered, or whose stored answer can't be read, is counted. Opting out records nothing, not even the opt-out itself. Development builds send to the production project, tagged `app_env: development`, so instrumentation can be checked before release and filtered out of the numbers.

## Considered Options

- **Opt-in consent**: the stricter default, but most people never answer, and a funnel of the few who do says little about the others.
- **A separate PostHog project for development**: clean numbers, but a second key to manage, and an event checked there is not proof it arrives in production.
