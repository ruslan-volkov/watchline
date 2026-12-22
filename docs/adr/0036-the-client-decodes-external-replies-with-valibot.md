# The client decodes external replies with Valibot

`packages/client` decodes the JSON it gets from outside with [Valibot](https://valibot.dev/) v1, at three edges: the NAS client (`nas/`), the catalogue function (`catalogue/catalogueFunction.ts`) and the direct TMDB provider (`catalogue/tmdb.ts`). Until now the NAS and TMDB replies were cast with `as T`, so a reply of the wrong shape failed later, far from its cause, and the catalogue reply was checked by hand-written guards. Valibot adds about 16.5 kB gzipped to the iOS bundle (about 1.5%), because Metro doesn't tree-shake, and 1.6 kB to the web. That is mostly the library, paid once: the schemas themselves cost about what guards would.

The Edge Functions decode one edge with it too: TMDB's replies in `sync-media/tmdbCatalogue.ts`, which the `sync-media` and `catalogue` functions share. Those replies were also cast with `as T`, and what comes out is stored in the `media` table for everyone. Effect was ruled out there by its bundle size and cold start (ADR 0032), but Valibot is small: `sync-media`'s bundle goes from 0.81 MB to 0.89 MB compressed, and its median cold boot from 57 ms to 76 ms in the local Edge runtime. Neither was measured on hosted Supabase.

The evidence is in the map [Pick a schema library for untrusted JSON at the client's edges](https://github.com/ruslan-volkov/watchline/issues/276) and its tickets.

## Considered Options

- **Hand-written guards, no library**: free in bundle size, but most of these replies have no guards yet, so it means writing many more. In a trial port, about 90 lines of catalogue guards became about 50 lines of schemas. A failure must also name the path to the bad field, which Valibot gives and guards would have to track by hand.
- **Zod Mini (v4)**: about 98 kB gzipped on mobile, because `zod/mini` re-exports every locale and has no deeper path to import. That is three times what Effect cost when ADR 0032 rejected it.
- **Effect Schema**: about 29 kB gzipped, rejected in ADR 0032.
- **Inline `npm:valibot@1.6.0` imports in the Edge Functions**, as `supabase-js` was imported until #394: the version is written once, but Supabase recommends a `deno.json` per function, and Jest would need a mapping for the `npm:` form.

## Consequences

- **A schema names only the fields Watchline reads** and ignores the rest, because Radarr and Sonarr versions drift and TMDB adds fields.
- **A reply sent back as a request body keeps its unknown fields** (`looseObject`). Radarr's and Sonarr's lookup replies become the body that adds the title, and Valibot's default `object` drops unknown fields without a type error. Only a round-trip test catches that.
- **A failure carries the path and the expected type, never the value** (ADR 0030). Valibot's own issues and messages contain the value, so they are never passed on as they are. The NAS client throws an `ArrError` and the catalogue a `CatalogueReplyError`, both with the kind `unexpected-reply`. The name `CatalogueError` already belongs to `sync-media`.
- **In the Edge Functions, a failed decode throws `sync-media`'s existing `CatalogueError('unavailable')`**, so `sync-media` keeps the older copy, as it does when TMDB is down.
- **`sync-media` and `catalogue` each have a `deno.json` pinning the same exact version of Valibot** as `packages/client/package.json`. They keep their own schemas and share nothing with `packages/client` (ADR 0009). A Jest test compares the pins, because Deno and Jest would otherwise use different versions without a warning.
- **Every Edge Function pins `supabase-js` in its `deno.json` too** (amended, #394), at the exact version `package-lock.json` installs for the apps and the client. The same Jest test compares them, so an upgrade changes both together.

## Not covered

- **`sync-media`'s replies to the client and PostgREST rows**: our own schema and migrations fix their shape.
- **Request bodies and Expo's push replies in the Edge Functions**: their hand-written checks work and are small. `nas-download-complete` is also lenient on purpose: bad Episodes still send a Notification with the title.
