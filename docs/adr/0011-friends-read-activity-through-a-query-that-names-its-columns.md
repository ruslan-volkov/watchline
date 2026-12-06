# Friends read Activity through a query that names its columns

A **Friend**'s screen and the « Regarde … » line on the Friends list read **Activity** through `fetchActivity` (`packages/client/src/friends/api.ts`), never through the query the app uses for your own **Watch Entries**. It selects the entry's id, user, **Status**, **Rating**, `last_activity_at` and the **Media** fields shown, by name, never `*`, so a column added to `watch_entries` later does not reach Friends until someone chooses to add it here.

What a Friend may read at all is still the database's call: the read rules on `watch_entries` and `episode_progress` return only accepted Friends who share their Activity, and never **Paused** entries or their **Marks** (migration 0037). The named columns keep the app from showing more than Activity; the read rules keep anyone from reading more.

## Considered Options

- **Reuse your own entries' query (`fetchEntries`)**: one query less, but it selects every column, so the Friend screen received whatever was added to Watch Entries, and it is ordered by `updated_at`, not by the latest Mark or Status change.
- **A view for Friends**: rejected in 0020 for Rating notes, because privacy would rest on callers picking the right relation.
