# A Remove waits for its Undo toast before it is sent

**Remove** erases a **Watch Entry** with its **Marks**, notes, **Rating** and dates, so an Undo that adds the **Media** back can't bring them back. So a Remove offered with an Undo toast (Media Search, on mobile and web) is held back: the entry leaves every list at once, but `remove_entry` is called only once the toast closes without Undo, and Undo just lets go of it (`useRemoveWithUndo` in `packages/client`).

- **One Remove waits at a time.** The next Remove, from any screen, sends the one before it straight away; on the web, where toasts stack, it also closes that Remove's toast.
- **The toast closing sends it, and only that.** On mobile the toast goes with its screen, so leaving the screen sends it; on the web the toast outlives the row and the page that asked, so the Remove waits for it. Each Remove is held on its own: the toast of an earlier Remove can't send or cancel a later one, even of the same Media. If the app is killed or the page closed first, nothing was erased and the entry is still there next time.
- **A Status set on the Media meanwhile cancels it**: the newer change wins.
- **A Remove the database refuses shows the entry again**, if it is still there; each app shows the failure as it shows any failed change.
- The lists leave a held entry out when they read the cache (`useWatchEntries`, `useTimelineItems`); the cache itself keeps it, so a refresh during the wait doesn't bring it back, and Undo has nothing to restore.

**Amended (#340): on the web, the Undo toast stays until it is dismissed.** It used to close after 5 seconds, which sent the Remove before a keyboard or screen-reader user could tab past the results to reach Undo (WCAG 2.2.1 Timing Adjustable). Now a web toast with an Undo closes only on its Close button, on Undo, when the next Remove sends the held one early, or when a Status set on the Media cancels the held one; toasts without an action still close after 5 seconds. The Cascade Undo toast (ADR 0002) stays the same way, and a new Cascade toast closes the one before it, so they don't pile up. This must hold when the toasts move onto Sonner (#183), whose toasts with an action close on a timer by default. So more Removes are still held when the page closes, and those entries are back next time, as above: better than a Remove becoming final before the User could reach Undo. Mobile is unchanged: its toast goes with its screen.

## Considered Options

- **Delete at once, re-add on Undo** (what came before): loses everything on the entry but its Status, and re-Marks a Completed **Series** dated today.
- **Soft-delete the entry for a while**: a migration and a column every read must filter, for what a client-side wait does.

## Consequences

- The Cascade Undo (ADR 0002) and the confirm-then-Remove on the Media details screens still erase at once.
