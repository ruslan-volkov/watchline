# Dropped entries live in the Library only

A **Dropped** entry is one the user has decided not to finish, so it shows up only in the Library (its « Abandonné » count and shelf). Home, the **Watchlist**, **Now Watching**, the **Timeline**, **Catch-up** and the calendar leave it out. This includes two places that might be expected to show it. Home counts as empty when every entry is Dropped, so the user sees « Rien à l'horizon » and not an empty list. The « En pause » list leaves out a Dropped entry even when it is still **Paused**: the user can only pick up a Paused entry, and a Dropped one is already out of every active view.

## Consequences

- An entry that was Paused and then Dropped keeps its Paused flag. If it is resumed by a **Mark**, it comes back as **Watching** and still Paused, so it appears in « En pause » again.
- `hasHomeContent` (`apps/mobile/src/features/watch/homeRows.ts`) and `pausedEntries` (`apps/mobile/src/features/watch/pausedEntries.ts`) hold the rule.
