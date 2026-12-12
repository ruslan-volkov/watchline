# A Track and a Status change wait for the server

Most writes in `packages/client` are optimistic (ADR 0006): Marks show at once and roll back on failure. A **Track** and a **Status** change by hand are not. The database can refuse them (a Status transition it doesn't allow), and a Status that jumps and then jumps back reads as a bug. So the control shows a spinner while the request is `sent`, then stays `confirmed` until the entries list holds the Watch Entry at its new Status, and never moves back to the old Status in between (`pendingStatus.ts`, `pendingTracks.ts`).

The request outlives its screen. When the User leaves before it answers, success goes silent, but a failure still reaches them, through the one alert of ADR 0024.

The exception is the Movie check on Home, which fills on tap like an Episode's Mark. When the server refuses Completed, it shows the « Statut non enregistré » alert and un-fills.

## Considered Options

- **Optimistic, like Marks**: instant, but a refused transition flips the Status back in front of the User, and a Track has no Watch Entry to show until the server has made one.
