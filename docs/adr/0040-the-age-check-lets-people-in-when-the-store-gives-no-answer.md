# The Age Check lets people in when the store gives no answer

The **Age Check** (#558) refuses someone only when the App Store or Google Play says they are under 16, holds them when the store asks for a verification, or when they decline to share their **Age Range** where a law covers them, and lets everyone else in. A failed call lets the person in too, is sent as an **Error Report**, and is checked again at the next launch: a broken store API must not lock everyone out of the app. Two cases look like mistakes in the code and are not.

**Android: `NOT_SHARED` lets the person in, and is remembered.** On iOS, declining to share shows the "age needed" screen, so the platforms seem to disagree. They don't: Google documents that `NOT_SHARED` comes from regions where sharing is the person's choice, while the US states with these laws answer `SHARED` or `VERIFICATION_REQUIRED` ([Play Age Signals](https://developer.android.com/google/play/age-signals/request-age-signals)). Known limit, accepted: someone let in this way is not checked again if they move to a covered state.

**iOS 26.2: the eligibility call is made, with no special case.** Apple's [iOS 26.2 release notes](https://developer.apple.com/documentation/ios-ipados-release-notes/ios-ipados-26_2-release-notes) list `AgeRangeService.isEligibleForAgeFeatures` as a runtime crash, fixed by recompiling against the 26.2 SDK. A native crash can't be caught from JavaScript, so the fix is the build: it must use the released Xcode 26.2 or newer. iOS 26.0 and 26.1 can't answer the call: people on them are let in, and it is not remembered, so they are checked once they update.

## Considered Options

- **Show "age needed" for `NOT_SHARED`**: would block people in places where no law asks for their age.
- **Skip the check on iOS 26.2**: no risk of the crash, but covered people on 26.2 would go unchecked, for a bug a newer SDK already fixes.
