# Dropped entries live in the Library only

A **Dropped** entry is one the user has decided not to finish, so it shows up only in the Library (its « Abandonné » count and shelf). Home, the **Watchlist**, **Now Watching**, the **Timeline**, **Catch-up** and the calendar leave it out. This includes two places that might be expected to show it. Home counts as empty when every entry is Dropped, so the user sees « Rien à l'horizon » and not an empty list. The « En pause » list leaves out a Dropped entry even when it is still **Paused**: the user can only pick up a Paused entry, and a Dropped one is already out of every active view.

**Amended (#458, #544): from the web's redesign (#452), its Library page holds every Watch Entry, in six views.** A Dropped entry shows in two of them, Dropped and Everything, and never in Now watching, Plan to watch or Paused. The rule for every other page is the same on the web.

## Consequences

- An entry that was Paused and then Dropped keeps its Paused flag. If it is resumed by a **Mark**, it comes back as **Watching** and still Paused, so it appears in « En pause » again.
- `hasHomeContent` (`packages/domain/src/watch/homeRows.ts`) and `pausedEntries` (`packages/domain/src/watch/pausedEntries.ts`) hold the rule.
