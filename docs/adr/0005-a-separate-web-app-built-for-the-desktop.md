# A separate web app, built for the desktop

The web app is the same signed-in Watchline as the mobile app, with every feature except Notifications, but laid out for a computer (columns, hover, keyboard, tables) and still readable on a phone's browser. So it is its own app in `apps/web`, not the Expo app rendered with `react-native-web`: a Vite single-page app with React, TanStack Router and TanStack Query, styled with Tailwind and shadcn/ui, hosted as a static site on Vercel. It shares rules, data access and design tokens with the mobile app, never screens (see ADR 0006).

## Considered Options

- **Expo Router on the web, in the mobile app**: one UI codebase, but a desktop layout would mean `.web.tsx` variants or width switches on almost every screen, and React Native primitives give up what the web does well: real hover, `<table>`, native keyboard handling, accessibility.
- **Next.js**: no page needs server rendering (no public pages, no SEO), so it adds a server model for nothing. A static SPA is enough and hosts anywhere. Its server would serve the web alone: anything server-side belongs in Supabase (Postgres functions, Edge Functions), where the mobile app reaches it too. The shared hooks are client-side TanStack Query, so Server Components would buy nothing. Revisit only for public pages that need link previews or indexing (a shareable Media page, say), and even then as a small addition beside the SPA.
- **Mantine or hand-written CSS Modules** instead of shadcn/ui: shadcn's components are copied into the repo on Radix primitives, so they are accessible by default and agents can read and change them like any other code.

## Consequences

- No web push. The phone stays the only Notification channel; the web shows the Daily Digest and Recommendations when it's opened.
- No server, so the Supabase session lives in `localStorage` (Supabase's default), exposed to XSS. A strict Content-Security-Policy on Vercel limits that; it's the same level of risk ADR 0001 accepts for the NAS API key in the browser.
- The TMDB token never ships on the web (amended, spec #164). Anyone who opens the page can read a web bundle. With a lifted token, anyone could use up TMDB's rate limit, and break its terms, in Watchline's name. So the web reaches Media Search, Trending and Media details through the `catalogue` Edge Function. The function holds the token as a secret and needs only the anon key, so Guests (ADR 0007) can search too. It sets `Cache-Control` on Trending (1 hour) and Media details (24 hours), so a browser doesn't ask twice. The mobile bundle still carries the token. The phone follows the web only if the #55 measurement of the function's latency says it can.
- Every Edge Function the web calls answers the browser's CORS preflight itself (`withCors`, `supabase/functions/_shared/cors.ts`). The hosted project passes the preflight to the function, while the local gateway answers it, so a function without it passes every local test and fails only on the hosted web.
- The `catalogue` function's Series details list the Seasons, Specials left out, without their Episodes: the web reads Episodes from the Catalogue copy, after Track, not from this function.
- Each pull request gets a Vercel preview on staging; production points at production.
- Playwright runs a handful of critical web journeys in CI against the local Supabase stack, on every pull request, the way pgTAP does for the database.
- The monorepo uses npm workspaces, without Turborepo until CI is slow.
