# The Daily Digest is decided in SQL

Who is due a **Daily Digest** and what it lists are decided by two database functions, `digest_due_users` and `digest_items`, and the `daily-digest` Edge Function only sends what they return. The Digest is then the User's Timeline « Aujourd'hui », computed by the same SQL in the User's own time zone, and cannot drift from what the app shows. The cost we accept: the nightly `sync-media` run is at 02:00 UTC, so a Digest due before it reads the previous night's copy.

The local stack replays the `watchline-daily-digest` cron job with the schema, then switches it off (`supabase/seed.sql`). A dev database therefore never sends a push, even with real push tokens seeded.

## Considered Options

- **Compute the Digest in the Edge Function**: TypeScript is easier to test than SQL, but it would be a second copy of the Timeline's rules that the app doesn't read.
