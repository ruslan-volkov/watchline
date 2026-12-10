# Friends read Activity through a query that names its columns

A **Friend**'s screen and the « Regarde … » line on the Friends list read **Activity** through queries of their own, never through the query the app uses for your own **Watch Entries**. A Friend's screen reads through `fetchFriendActivity` (`packages/client/src/friends/api.ts`), in pages. The « Regarde … » line reads through the database function `friends_watching` (migration 0050), called by `fetchFriendsWatching`, which returns each Friend's latest Watching entry and no more. Both select the entry's id, user, **Status**, **Rating**, `last_activity_at` and the **Media** fields shown, by name, never `*`, so a column added to `watch_entries` or `media` later does not reach Friends until someone chooses to add it here. The function's return shape names those columns too.

`friends_watching` is `security invoker`, so the read rules below decide what it returns, as they do for the select. It is a function, not a view: see the options below.

When a Friend has two Watching entries with the same `last_activity_at`, the line shows the one with the greater entry id. Until 0050 the app kept whichever of the tied rows Postgres returned first, which no order fixed, so the line could flip between two titles on a refresh.

What a Friend may read at all is still the database's call: the read rules on `watch_entries` and `episode_progress` return only accepted Friends who share their Activity, and never **Paused** entries or their **Marks** (migration 0037). The named columns keep the app from showing more than Activity; the read rules keep anyone from reading more.

## Considered Options

- **Reuse your own entries' query (`fetchEntries`)**: one query less, but it selects every column, so the Friend screen received whatever was added to Watch Entries, and it is ordered by `updated_at`, not by the latest Mark or Status change.
- **A view for Friends**: rejected in 0020 for Rating notes, because privacy would rest on callers picking the right relation. The same holds for the « Regarde … » line, so its one-row-per-Friend read is a function.
- **Read every Friend's Watching entries and keep the latest per Friend in the app**: what the « Regarde … » line did until 0050. The read grew with every Friend's library and the Data API cut it at `max_rows` without saying so.
