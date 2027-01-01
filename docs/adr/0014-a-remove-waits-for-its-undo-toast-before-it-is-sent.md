# A Remove waits for its Undo toast before it is sent

**Remove** erases a **Watch Entry** with its **Marks**, notes, **Rating** and dates, so an Undo that adds the **Media** back can't bring them back. So a Remove offered with an Undo toast (Media Search, on mobile and web) is held back: the entry leaves every list at once, but `remove_entry` is called only once the toast closes without Undo, and Undo just lets go of it (`useRemoveWithUndo` in `packages/client`).

- **One Remove waits at a time.** The next Remove, from any screen, sends the one before it straight away; on the web, where toasts stack, it also closes that Remove's toast.
- **The toast closing sends it, and only that.** On mobile the toast goes with its screen, so leaving the screen sends it; on the web the toast outlives the row and the page that asked, so the Remove waits for it. Each Remove is held on its own: the toast of an earlier Remove can't send or cancel a later one, even of the same Media. If the app is killed or the page closed first, nothing was erased and the entry is still there next time.
- **A Status set on the Media meanwhile cancels it**: the newer change wins.
- **A Remove the database refuses shows the entry again**, if it is still there; each app shows the failure as it shows any failed change.
- The lists leave a held entry out when they read the cache (`useWatchEntries`, `useTimelineItems`); the cache itself keeps it, so a refresh during the wait doesn't bring it back, and Undo has nothing to restore.

**Amended (#340): on the web, the Undo toast stays until it is dismissed.** It used to close after 5 seconds, which sent the Remove before a keyboard or screen-reader user could tab past the results to reach Undo (WCAG 2.2.1 Timing Adjustable). Now a web toast with an Undo closes only on its Close button, on Undo, when the next Remove sends the held one early, or when a Status set on the Media cancels the held one; every other toast still closes after 5 seconds, the Cascade Undo toast (ADR 0002) included: it erases nothing, and a toast that stays open covers the bottom of the page. This must hold for any toast library the web moves to, since most close toasts on a timer by default; for now it keeps its own toast (#464). So more Removes are still held when the page closes, and those entries are back next time, as above: better than a Remove becoming final before the User could reach Undo. Mobile is unchanged: its toast goes with its screen.

## Considered Options

- **Delete at once, re-add on Undo** (what came before): loses everything on the entry but its Status, and re-Marks a Completed **Series** dated today.
- **Soft-delete the entry for a while**: a migration and a column every read must filter, for what a client-side wait does.

## Consequences

- The Cascade Undo (ADR 0002) and the confirm-then-Remove on the phone's Media details screen still erase at once.
- **Amended (#458): from the web's redesign (#452), every Remove there is held this way**, from the Media page too, which drops its confirmation.

**Amended (#570): on the web, a toast that closes by itself pauses while it is hovered or holds the focus.** The Undo toast after a **Mark** from Home or the Library, and the Cascade's (ADR 0002), still close after 5 seconds, but the timer stops while the pointer is over the toast or the focus is inside it, and starts again with the time it had left once both have gone. So a keyboard or screen-reader user who reaches Undo keeps it for as long as they need (WCAG 2.2.1), and a toast that nobody touches still leaves the bottom of the page. Every timed toast pauses the same way, a failed change and the thanks for Feedback included, since they share one timer. The Remove toast is unchanged: it stays until it is dismissed. A new Mark's toast replaces the one before it, so only the last Mark can be undone from a toast.
