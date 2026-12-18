# What the mobile and web apps share: rules, data access and tokens, not screens

The two apps share everything below the screens, so they can't drift apart, and nothing above them, so each can be built for its device:

- **The database decides.** Status transitions, Marks, Cascades, the Timeline and who can see what live in Postgres functions and RLS. Both apps call them; neither re-implements them.
- **`packages/domain`**: pure TypeScript that derives what to show from that data (Series progress, Home rows, release lines, the Recommendations feed, the Radarr and Sonarr rules). It imports nothing from React, React Native or Supabase, and takes the current time as an argument.
- **`packages/client`**: a `createClient({ storage })` factory instead of today's global client, the `api` functions that take that client, the query-key factories, and the TanStack Query hooks with their optimistic updates, cache invalidation and Undo. Hooks return errors; each app decides how to show them.
- **Amended (#115): the generated database types live in `packages/domain`, not `client`** (types only, no runtime code), because `domain` needs the schema's enumerations and sits below `client`. `client` re-exports them.
- **Amended (#126): React and TanStack Query are peer dependencies of `packages/client`**, so the hooks share the app's single React and QueryClient instead of bringing their own copies.
- **Amended (#127): `packages/client` may import the `sync-media` files it shares with that Edge Function** (`catalogue.ts`, `freshness.ts`, `fixtures.ts`); they stay in `supabase/functions` so Deno deploys keep working, and no app imports them.
- **`packages/tokens`** (`@watchline/tokens`): the colour, spacing and radius values, read by the React Native theme and by the Tailwind config. UI copy such as the status labels stays in each app. Because `tokens` imports nothing, its status keys are a local copy of the `watch_status` enum, kept in line by `statusColors.test.ts`.
- **Amended (#167): `packages/i18n`** (`@watchline/i18n`) **holds the UI copy both apps share, in French and English**: the `Language` type, the default-Language rule and the rule both apps follow for the Language they speak (`appLanguage`: the profile's, else the default rule applied to the device's or browser's language, #321), and typed i18next resources keyed by the codes `domain` returns, with the formatters they use (dates and Episode lists through `Intl`). Like `tokens`, it imports nothing, so its status keys are a local copy of the `watch_status` enum, kept in line by a test in the mobile app; only its tests import i18next, to render the messages. **`domain` returns codes and values, not text**: the Status label key, the release line, Series Progress, the entry errors, the Timeline's groups, countdowns, Air Dates, Home shelf subtitles and month headers (#314), and the Watchlist and Now Watching subtitles and the NAS download states (#315) are done. No `domain` file holds French any more, and the guard's `no-domain-prose` rule keeps it that way. The label for a download that hasn't started stays with the caller, which passes it in. This replaces the rule above that the status labels stay in each app: copy both apps show lives in `i18n`, and screen copy stays in each app, in its own i18next namespace.
- **Amended (#283): a message goes in `shared` because of where it comes from, not who shows it today.** Every message keyed by a code `domain` returns lives in `shared`, even before the web shows it (the Timeline, the Watchlist and Now Watching subtitles, Air Dates); other screen text stays in its app's namespace. Putting all copy in `shared` was rejected: each app would ship the other's strings, a typo in one app's screen would become an `i18n` change, and the keys would need app prefixes, rebuilding the namespaces inside one file.
- **Each app keeps** its routes, screens and components, and everything tied to its platform: session and settings storage, Notifications, haptics, image picking, analytics (`posthog-react-native` or `posthog-js`).

## Considered Options

- **Each app writes its own hooks on top of the shared `api`**: simpler packages, but the optimistic updates and cache invalidation are the hardest code in the app, and two copies would disagree within weeks.
- **Shared UI components** (React Native everywhere through `react-native-web`): rejected with ADR 0005.

## Consequences

- dependency-cruiser enforces the direction: apps → `client` → `domain`, `tokens` and `i18n` free-standing, and nothing in `domain` or `client` reaching for a platform module.
- The two hooks that call React Native's `Alert` today (`useNowWatching`, `useDownloads`) and the screens that import Supabase directly (#50) change before they move into `packages/client`.
