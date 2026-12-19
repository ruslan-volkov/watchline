# A failed change is reported once

Screens fire mutations without error handling of their own, and the app reports every failed write once, in one place: the root `MutationCache`'s `onError`, which raises the global « Action impossible » alert on mobile and a toast on the web. So no write fails silently, a rejected insert or a dropped network included. Two kinds of failure skip it, because the screen that asked explains them where the change was made: an `EntryError`, which is the database's rules refusing the change with a reason, and any failure of a mutation whose `meta` carries `callerReportsFailures` (a Track and a Status change by hand, ADR 0025). A failure is never shown twice.

This is how each app applies ADR 0006's "hooks return errors; each app decides how to show them".

**Amended (#264): the web toast ignores `callerReportsFailures`.** A web screen explains only one kind of failure itself: a refusal (`EntryError`). It leaves everything else to the toast. So the web toast skips refusals, shows every other failure, and doesn't check `callerReportsFailures`. Mobile needs that flag because its Track and Status screens explain every failure themselves, not only refusals.
