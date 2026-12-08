# Catalogue latency

A page that times Media Search, Trending and Media details through the catalogue Edge
Function on staging, against the same reads straight from TMDB, in the browser it's opened in.
It reports p50 and p95 for each, with cold starts kept separate, and its verdict against the
budget. The results go on #55: they decide whether the mobile app moves to the function. The
web stays on it either way.

**The budget**, agreed before measuring: p95 ≤ 400 ms per Media Search keystroke through the
function, after the web's 250 ms debounce. Cold starts are reported apart and don't count.

The page is not part of the web app. It has its own Vite dev server with this folder as its
root, so `vite build` never sees it and it never ships.

## What it measures

- **Through the function**, as the web asks: `GET /functions/v1/catalogue/…?language=fr`
  with the anon key.
- **TMDB directly**, as the phone asks (`packages/client/src/catalogue/tmdb.ts`), in
  `fr-FR`. A Series' details are its show, then each of its Seasons side by side, so they
  take several requests. The figure is the time for all of them.
- **Warm rounds** (20 by default): each sends Media Search (a different query each round,
  as a person typing), Trending and the details through both, 250 ms apart. Which one goes
  first alternates by round.
- **Cold starts** (3 by default): a Media Search through both after 120 s with no request.
  Nothing in an answer says whether the function's worker was really cold. The figure is
  the first keystroke after a pause, including any new connection and the CORS preflight.
- Every time runs from sending the request to reading its whole body. The browser cache is
  bypassed (`cache: 'no-store'`), so Trending and details hit the network each time.

The query string changes the plan: `?rounds=50&cold=5&idle=300&details=movie/438631`.
`details` takes `tv/<tmdbId>` or `movie/<tmdbId>`. The default is Severance (`tv/95396`),
which has several Seasons.

## Configure it

It reads three variables from the environment, or from `apps/web/.env.latency`, which git
ignores:

```sh
LATENCY_SUPABASE_URL=https://<staging-ref>.supabase.co
LATENCY_SUPABASE_ANON_KEY=<staging anon key>
LATENCY_TMDB_ACCESS_TOKEN=<TMDB v4 read access token>
```

The staging values are the ones in `apps/web/.env.staging` (`VITE_SUPABASE_URL`,
`VITE_SUPABASE_ANON_KEY`). The TMDB token is the one the phone builds with
(`EXPO_PUBLIC_TMDB_ACCESS_TOKEN`). The server stops at once and names any variable that's
missing.

The dev server hands the TMDB token to the page, so the token can be read by anyone who can
open the page. The server listens on every network interface, so run it only on a network
you trust: your own Wi-Fi, or your phone's hotspot.

## Run it from a desktop browser

```sh
npm run latency -w apps/web
```

1. Open `http://localhost:5174`.
2. Fill in **Where**, for example `Desktop, Firefox, fibre`.
3. Press **Start** and keep the tab in front. With the defaults it takes about 7 minutes:
   6 of them are the cold-start pauses.
4. Press **Copy the report** and paste it as a comment on #55.

## Run it from a phone on mobile data

The phone has to send its requests over mobile data, not over Wi-Fi. Make the phone the
hotspot: the laptop serves the page over the hotspot, and the phone's own requests to staging
and TMDB go out over its mobile data.

1. Turn on the phone's hotspot and join it from the laptop.
2. On the laptop, run `npm run latency -w apps/web`. Vite prints a `Network:` address, for
   example `http://172.20.10.2:5174`.
3. On the phone, open that address. Fill in **Where**, for example `iPhone 15, Safari, 4G`.
4. Press **Start**. Keep the screen on and the browser in front: a phone slows down or stops
   timers in a background tab, which would distort the cold-start pauses.
5. Press **Copy the report**. Over plain `http` the phone has no clipboard API, so the button
   selects the report instead: copy it from there and post it on #55.

## What to post on #55

The desktop report, the phone report, the verdict each gives against the 400 ms budget, and
a recommendation for mobile. Pick the function, direct TMDB, or measure again, and say why.
