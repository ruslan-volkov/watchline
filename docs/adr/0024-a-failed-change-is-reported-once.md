# A failed change is reported once

Screens fire mutations without error handling of their own, and the app reports every failed write once, in one place: the root `MutationCache`'s `onError`, which raises the global « Action impossible » alert on mobile and a toast on the web. So no write fails silently, a rejected insert or a dropped network included. Two kinds of failure skip it, because the screen that asked explains them where the change was made: an `EntryError`, which is the database's rules refusing the change with a reason, and any failure of a mutation whose `meta` carries `callerReportsFailures` (a Track and a Status change by hand, ADR 0025). A failure is never shown twice.

This is how each app applies ADR 0006's "hooks return errors; each app decides how to show them".

**Amended (#264): the web toast ignores `callerReportsFailures`.** A web screen explains only one kind of failure itself: a refusal (`EntryError`). It leaves everything else to the toast. So the web toast skips refusals, shows every other failure, and doesn't check `callerReportsFailures`. Mobile needs that flag because its Track and Status screens explain every failure themselves, not only refusals.

**Amended (#329): a Profile setting reports its own failure.** A Profile setting is a write outside react-query: `updateProfile` shows the change at once and puts the old value back when the save fails, so the `MutationCache` never sees it. The phone's Profile screen reports that failure itself, once, through one helper (`saveSetting`) for every setting: the same « Action impossible » alert, or for the Language a message saying which Language the app stayed in. The web catches the same rejection with its toast.

**Amended (#425): the Feedback form reports its own failures.** Sending Feedback is a plain call to `send_feedback`, not a react-query mutation, so neither app's `MutationCache` sees it. As a mutation, every failed send would reach the web toast too, and be reported a second time beside the form's own message. `useFeedbackForm` in `packages/client` catches the failure, Guest creation included, and returns which one to show: the limit, or "sending failed" with the draft kept. Each app's form shows it, once, and nothing else does.

**Amended (#484): signing out reports its own failure.** Signing out is a write outside react-query too, and `signOut` now throws when the server could not sign the person out and they are still signed in. The phone's Profile screen catches it with the « Action impossible » alert; the web catches it with its toast.
