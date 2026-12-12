# `sync-media` is the only writer of the Catalogue copy

The apps never write the `media`, `seasons` or `episodes` tables: migration `0023` takes the grant away, and the `sync-media` Edge Function writes them as `service_role` through `apply_media_snapshot`. `syncMedia` in `packages/client/src/media/syncMedia.ts` is the only way a Media enters the copy or is refreshed: by default when the copy is older than `COPY_MAX_AGE_HOURS` (24), or from any copy however old with `{ anyCopy: true }`. When a refresh fails, the function still answers with the older copy and sets `error`. When there is no copy at all, the caller does not create the Watch Entry.

A snapshot is all or nothing. `apply_media_snapshot` replaces the whole copy of a Media, so a partial snapshot would shrink it: when one Season can't be read, the whole fetch fails as `unavailable`, even on a TMDB 404 for that Season, because the Series itself exists.

Without `TMDB_ACCESS_TOKEN`, `sync-media` answers from the fixture Catalogue (`fixtures.ts`) instead of failing. A local stack, Maestro and an empty local backend then run offline against the same Media as the app's offline Media Search, which reads the same fixtures (ADR 0009).

## Considered Options

- **Let the apps upsert the copy themselves**: no Edge Function on the Track path, but every client would hold the rules for a snapshot, a User could write any title, and the copy's freshness would depend on whichever build wrote it.
- **Apply the Seasons that came back and skip the others**: a Series would lose Seasons, Episodes and the Marks shown against them until the next good sync.
