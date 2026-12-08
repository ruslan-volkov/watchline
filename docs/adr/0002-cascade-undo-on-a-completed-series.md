# Undoing a Cascade puts the Status back, except on a Completed Series

A **Cascade**'s « Annuler » should leave the **Watch Entry** as it was before the Cascade, but the database has no "restore" step: Undo is an **Unmark** of the Cascade's **Episodes** followed, when needed, by setting the old **Status** again. So: an entry the Cascade created is **Removed**; a **Plan to Watch** or **Dropped** Series is Unmarked and then set back to that Status; a **Watching** one is only Unmarked. A Series that was **Completed** is only Unmarked, and stays wherever the Unmark leaves it (**Watching** when a counted Mark went): setting Completed again by hand **Marks** every Episode not yet Marked, which would put back the very Marks the user just took back.

## Considered Options

- **A dedicated database function that restores the entry as it was** (Status, dates and Marks): exact, but a second write path for Marks and dates beside the transition functions, for one toast.
- **Setting Completed again after the Unmark**: restores the Status, but re-Marks everything, so the Undo undoes nothing.

## Consequences

- Undoing a Cascade on a Completed Series can leave it Watching. In practice a Cascade on a Completed Series only happens after the Catalogue listed new Episodes in a finished Season, so this is rare.
- `cascadeUndo` in `packages/domain/src/watch/cascadeUndo.ts` holds the rule; `useMarkFlow`'s `mark(…).undo()` (`packages/client/src/watch/markFlow.ts`) applies it.
