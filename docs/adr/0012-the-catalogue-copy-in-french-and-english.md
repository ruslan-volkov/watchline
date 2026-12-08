# The Catalogue copy holds French and English

Watchline speaks French or English, the User's **Language**, so every text of the **Catalogue** copy a person reads is stored in both: a **Media**'s title and overview, a Season's name and an **Episode**'s title. `sync-media` asks TMDB for each in French and in English and writes both through `apply_media_snapshot` (migration `0045`). The French stays in the columns every reader already read (`media.title`, `seasons.name`, `episodes.title`); the English sits beside it in `_en` columns, and the Media's original title in `media.original_title`. A reader picks the column for its User's Language.

Both are stored, rather than the English fetched when a reader needs it, because the readers that need it can't fetch: the Timeline and the Daily Digest are SQL functions, Notifications are sent by Edge Functions on a schedule, and lists embed `media` in one Data API read. Fetching on demand would put a TMDB call per Media in each of them, and the copy exists so that they never call TMDB (`0023`).

A missing translation falls back to the other Language, then to the original title (for a Season or an Episode, which has none, to its generic name in that Language, « Saison 2 » or "Season 2"). One pure rule, `inLanguage` in `supabase/functions/sync-media/catalogue.ts`, applies it. `sync-media` applies it before writing, so a synced copy has every title and name in both Languages; only an overview neither Language has is empty. The Catalogue Edge Function (ADR 0009) reuses the same module and calls the rule with the Language it is asked for.

Copies written before `0045` have no English, and the English exists only in TMDB, so they are back-filled by a re-sync, not by SQL: `0045` marks them never synced, and the scheduled sync and the details screens refresh them (`docs/deployment.md`).

## Considered Options

- **Fetch the English on demand**: nothing to store or back-fill, but a TMDB call in every reader, including the SQL ones that can't make it.
- **Rename the French columns to `_fr`**: symmetric, but it rewrites every reader of the copy at once, while nothing reads English yet. The French columns keep their names; renaming them can come with the "Mobile in English" spec if it is worth it then.
- **Store only what TMDB sends and let readers fall back**: keeps a missing translation visible in the data, but every reader, SQL ones included, would repeat the rule, and the French columns the existing readers rely on would become nullable.
