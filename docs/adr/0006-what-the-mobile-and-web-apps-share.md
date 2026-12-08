# What the mobile and web apps share: rules, data access and tokens, not screens

The two apps share everything below the screens, so they can't drift apart, and nothing above them, so each can be built for its device:

- **The database decides.** Status transitions, Marks, Cascades, the Timeline and who can see what live in Postgres functions and RLS. Both apps call them; neither re-implements them.
- **`packages/domain`**: pure TypeScript that derives what to show from that data (Series progress, Home rows, release lines, the Recommendations feed, the Radarr and Sonarr rules). It imports nothing from React, React Native or Supabase, and takes the current time as an argument.
- **`packages/client`**: a `createClient({ storage })` factory instead of today's global client, the `api` functions that take that client, the query-key factories, and the TanStack Query hooks with their optimistic updates, cache invalidation and Undo. Hooks return errors; each app decides how to show them.
- **Amended (#115): the generated database types live in `packages/domain`, not `client`** (types only, no runtime code), because `domain` needs the schema's enumerations and sits below `client`. `client` re-exports them.
- **Amended (#126): React and TanStack Query are peer dependencies of `packages/client`**, so the hooks share the app's single React and QueryClient instead of bringing their own copies.
- **Amended (#127): `packages/client` may import the `sync-media` files it shares with that Edge Function** (`catalogue.ts`, `freshness.ts`, `fixtures.ts`); they stay in `supabase/functions` so Deno deploys keep working, and no app imports them.
- **`packages/tokens`** (`@watchline/tokens`): the colour, spacing and radius values, read by the React Native theme and by the Tailwind config. Because `tokens` imports nothing, its status keys are a local copy of the `watch_status` enum, kept in line by `statusColors.test.ts`.
- **Amended (phase 6): `packages/i18n`** (`@watchline/i18n`) holds what both apps say the same way, in French and English: the Status labels, release lines, Timeline groups, Series Progress and errors, keyed by the codes `domain` returns (`domain` returns codes and values, never text), with the `Language` type and the formatting those messages need. Both apps read it through i18next. Copy belonging to one screen stays in that app's own catalogue; Edge Functions keep their own Notification text (ADR 0009). It imports nothing, like `tokens`.
- **Each app keeps** its routes, screens and components, and everything tied to its platform: session and settings storage, Notifications, haptics, image picking, analytics (`posthog-react-native` or `posthog-js`).

## Considered Options

- **Each app writes its own hooks on top of the shared `api`**: simpler packages, but the optimistic updates and cache invalidation are the hardest code in the app, and two copies would disagree within weeks.
- **Shared UI components** (React Native everywhere through `react-native-web`): rejected with ADR 0005.

## Consequences

- dependency-cruiser enforces the direction: apps → `client` → `domain`, `tokens` free-standing, and nothing in `domain` or `client` reaching for a platform module.
- The two hooks that call React Native's `Alert` today (`useNowWatching`, `useDownloads`) and the screens that import Supabase directly (#50) change before they move into `packages/client`.
