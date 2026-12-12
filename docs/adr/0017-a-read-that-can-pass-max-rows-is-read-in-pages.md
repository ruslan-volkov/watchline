# A read that can pass `max_rows` is read in pages

The Data API cuts every answer at `max_rows` (1000, `supabase/config.toml`) and says nothing: the client gets 1000 rows and no error. So any read whose row count grows with the product's age goes through `readInPages`, which asks for ranges of `READ_PAGE_SIZE` (500) until one comes back short. The page is well under `max_rows`, so a full page is never a cut one. The read is ordered on a unique key that no write changes, usually `id`, and sorted for display afterwards: ordering the pages on a moving column such as `last_activity_at` would let a write between two pages skip a row or return it twice (ADR 0011's Friend Activity is ordered on `id` for this reason). The apps use `packages/client/src/readInPages.ts`. The Edge Functions keep their own copy in `supabase/functions/_shared/pages.ts` (ADR 0009), ordered on `user_id, token` for push recipients, `user_id, title, entry_id` for Digest items, and `id` for friendships.

## Considered Options

- **Raise `max_rows`**: it moves the cut without removing it, and makes every unbounded read heavier.
- **A database function per growing read that returns only what the screen shows**: what `friends_watching` does (ADR 0011) when the screen needs one row per group. For a list the screen shows in full, a function would return the same rows a paged read does.
