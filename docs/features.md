# Feature map

Every user-facing feature of Ostensibly, grouped by area, with the end-to-end flow that covers it. Terms follow `GLOSSARY.md`.

- **Mobile e2e**: a Maestro flow in `apps/mobile/.maestro/`, run by `npm run test:e2e`.
- **Web e2e**: a test in `apps/web/e2e/` (Playwright), in `journey.e2e.ts` unless the row names another file.
- **none**: no end-to-end test. The feature may still have unit tests next to its code.

When a change adds a feature, add its row. When it adds or removes a flow, update the rows that flow covers.

## Account

| Feature                                                                                            | Mobile e2e                           | Web e2e                          |
| -------------------------------------------------------------------------------------------------- | ------------------------------------ | -------------------------------- |
| Sign up with email and password                                                                    | `subflows/sign-up.yaml` (every flow) | `guestSignUp.e2e.ts` (a Guest)   |
| Confirm the email from its link                                                                    | none                                 | none                             |
| Sign in to an existing account                                                                     | `sign-out-sign-in.yaml`              | journey: sign in, search, Track… |
| Onboarding: welcome, pick a username                                                               | `subflows/sign-up.yaml`              | `guestSignUp.e2e.ts` (username)  |
| Profile that couldn’t be loaded, with a retry                                                      | none                                 | none                             |
| Page whose script didn’t load: reloads once, then says so                                          | —                                    | `bootFailure.e2e.ts`             |
| Try Ostensibly as a Guest (anonymous sign-in)                                                      | —                                    | journey: search with no session… |
| A Guest signs up and keeps their list                                                              | —                                    | `guestSignUp.e2e.ts`             |
| Edit the profile: username and photo                                                               | none                                 | —                                |
| Sign out                                                                                           | `sign-out-sign-in.yaml`              | none                             |
| Delete the account                                                                                 | `delete-account.yaml`                | `deleteAccount.e2e.ts`           |
| Read the privacy policy, with or without a session                                                 | none                                 | `privacy.e2e.ts`                 |
| Age Check at launch, where an age law covers the person (refused under 16, age needed, Play Store) | none (the e2e build turns it off)    | —                                |

## Search and Track

| Feature                                                                               | Mobile e2e                                                            | Web e2e                                          |
| ------------------------------------------------------------------------------------- | --------------------------------------------------------------------- | ------------------------------------------------ |
| Trending titles on an empty search                                                    | `subflows/sign-up.yaml` (waits for it)                                | none                                             |
| Search the Catalogue                                                                  | `onboarding-add-title.yaml`, most flows                               | journey: sign in, search…                        |
| Search or Trending that failed, with a retry                                          | none                                                                  | none                                             |
| Track a Media from a search result, with a Status                                     | `onboarding-add-title.yaml`, `now-watching.yaml`, `rating-notes.yaml` | `popups.e2e.ts` (keyboard)                       |
| Change a result's Status in place; Completed refused says "Not all out yet" (web)     | —                                                                     | `popups.e2e.ts` (keyboard)                       |
| Remove a result with its held Undo, focus back on "Add" (web)                         | —                                                                     | `popups.e2e.ts` (keyboard)                       |
| Trending as posters with "Add": its own loading, failure and empty text (web)         | —                                                                     | `shortcuts.e2e.ts` (widths), `navigation.e2e.ts` |
| Trending one click from Home; clearing a search goes back to the page before it (web) | —                                                                     | `home.e2e.ts`                                    |
| The empty search field offers Trending, from any page (web)                           | —                                                                     | `home.e2e.ts`                                    |
| Loading, the number of results and "Added as Watching" announced (web)                | —                                                                     | `popups.e2e.ts` (keyboard)                       |
| Track a Media from its details, by picking a Status                                   | `status-by-hand.yaml`, `last-watched.yaml`                            | both journeys                                    |
| Series set to Watching: pick the last Episode watched                                 | `last-watched.yaml`, `now-watching.yaml` (Later)                      | `home.e2e.ts`: picked by keyboard from search    |

## Media detail

| Feature                                                                              | Mobile e2e                                   | Web e2e                            |
| ------------------------------------------------------------------------------------ | -------------------------------------------- | ---------------------------------- |
| Change the Status with the segments                                                  | `status-by-hand.yaml`, `dropped.yaml`        | none                               |
| Series: Seasons, Episodes and Progress from the Catalogue copy                       | `series-progress.yaml`                       | journey: sign in…                  |
| Mark an Episode, and skip ahead to one                                               | `series-progress.yaml`, `dropped.yaml`       | journey: sign in…                  |
| Mark or unmark a whole Season                                                        | `series-progress.yaml`                       | none                               |
| Show and Mark Specials                                                               | none                                         | journey: sign in…                  |
| Mark with a Cascade ("this one + the earlier ones")                                  | `status-by-hand.yaml`                        | journey: sign in… (with a Special) |
| Mark a whole Season with a Cascade ("this season + the earlier ones"), or Cancel     | `season-cascade.yaml`                        | `media.e2e.ts`                     |
| Undo a Cascade from the toast                                                        | `status-by-hand.yaml`, `season-cascade.yaml` | none                               |
| Completed by hand Marks every Episode; refused while Episodes haven't Aired          | `status-by-hand.yaml`                        | none                               |
| Rate a title, with a note                                                            | `rating-notes.yaml`                          | `media.e2e.ts`                     |
| Skip the rating offer                                                                | `status-by-hand.yaml`                        | none                               |
| Edit an existing rating                                                              | none                                         | none                               |
| Pause and resume a Series                                                            | `pause-remove.yaml`                          | none                               |
| Remove a Media, with its undo toast                                                  | `pause-remove.yaml` (from Media Search)      | `media.e2e.ts`                     |
| Movie check (Mark a Movie watched)                                                   | none                                         | —                                  |
| Mark celebrations (confetti, spray)                                                  | none                                         | —                                  |
| Media page (web): "Your entry" sticky, scrollable to its end, one column under 900px | —                                            | `media.e2e.ts`                     |
| Media page (web), under 900px: entry in two lines, Seasons right below               | —                                            | `media.e2e.ts`                     |
| Media page (web): "Track" with a Status when not tracked                             | —                                            | `popups.e2e.ts`, `about.e2e.ts`    |
| Media page (web): Progress and Next Episode with "Mark S1 E4"                        | —                                            | journey: sign in…                  |
| Media page (web): Rating as five stars with halves, set and cleared in place         | —                                            | `media.e2e.ts`                     |
| Media page (web): notes opened in place, saved with a button                         | —                                            | `media.e2e.ts`                     |
| Media page (web): Remove held with Undo, Marks and Rating back after Undo            | —                                            | `media.e2e.ts`                     |
| Media page (web): the Rating offer after a Completed                                 | —                                            | `popups.e2e.ts`                    |
| Media page (web): Seasons fold, the one in progress open, with "Open all"            | —                                            | `media.e2e.ts`                     |
| Media page (web): each Season’s count over all its listed Episodes                   | —                                            | `media.e2e.ts`                     |
| Media page (web): "More like this", untracked first, five then "Show more"           | —                                            | `media.e2e.ts`                     |
| Media page (web): "More like this" for a visitor with no session                     | —                                            | `media.e2e.ts`                     |
| Media not found                                                                      | none                                         | none                               |
| Media details that couldn’t be loaded, with a retry                                  | none                                         | none                               |

## Home, Watchlist, Library

| Feature                                                                         | Mobile e2e                                           | Web e2e                            |
| ------------------------------------------------------------------------------- | ---------------------------------------------------- | ---------------------------------- |
| Home: Catch-up list, Mark the next Episode from it                              | `now-watching.yaml`                                  | `home.e2e.ts`                      |
| Home: calendar view                                                             | none                                                 | —                                  |
| Home as a list (web): Today, Also out now, Coming up and Later, Catch-up beside | —                                                    | `home.e2e.ts`                      |
| Home: Season Progress as dots, with a text equivalent (web)                     | —                                                    | `home.e2e.ts`                      |
| Home: "Not dated yet", closed, with its count (web)                             | —                                                    | none                               |
| Home: the round Mark on what is out, with the Rating and an Undo toast (web)    | —                                                    | `home.e2e.ts`                      |
| Home by month (web): `view=month` in the address, kept on reload                | —                                                    | `home.e2e.ts`                      |
| Home by month (web): year line from 900px, six months at a time                 | —                                                    | `home.e2e.ts`                      |
| Home by month (web): shelves under 900px, earlier months behind a button        | —                                                    | `home.e2e.ts`                      |
| Home: empty, with an invitation and Trending to add from (web)                  | —                                                    | `home.e2e.ts`, `navigation.e2e.ts` |
| Home: Trending stays after a first title, with "See my Home" (web)              | —                                                    | `home.e2e.ts`                      |
| Home: pinch the calendar to change its columns                                  | none                                                 | —                                  |
| Watchlist: Watching and Planned sections                                        | `onboarding-add-title.yaml`, `now-watching.yaml`     | —                                  |
| Watchlist: filter by Movies or Series                                           | none                                                 | —                                  |
| Dropped leaves the Watchlist and Catch-up                                       | `dropped.yaml`                                       | —                                  |
| Library: shelves, Dropped shelf                                                 | `dropped.yaml`                                       | —                                  |
| Library: sort by recent, rating or title                                        | none                                                 | —                                  |
| Library: counters (movies, series, episodes, average)                           | none                                                 | —                                  |
| Library (web): six views with counts, Now watching first, view in the address   | —                                                    | `library.e2e.ts`                   |
| Library (web): All / Movies / Series filter, kept across views, Back and reload | —                                                    | `library.e2e.ts`                   |
| Library (web): sort by last change, title, year, rating or Status               | —                                                    | `library.e2e.ts`                   |
| Library (web): posters or rows, rows with their view's columns                  | —                                                    | `library.e2e.ts`                   |
| Library (web): counters above the title, Season Progress on Series              | —                                                    | `library.e2e.ts`                   |
| Library (web): empty texts, an empty Library leads to Media Search              | —                                                    | none                               |
| Library (web): Status from its pill, focus to the next title                    | —                                                    | `library.e2e.ts`                   |
| Library (web): Pause, Resume and Remove from “…”, Remove with Undo              | —                                                    | `library.e2e.ts`                   |
| Library (web): round Mark in Now watching, with Undo                            | —                                                    | `library.e2e.ts`                   |
| Library (web): “…” holds the Status moves in rows at a phone's width            | —                                                    | `library.e2e.ts`                   |
| Library (web): lists and filters in two rows at a phone's width                 | —                                                    | `library.e2e.ts`                   |
| Paused list, resume from it                                                     | `pause-remove.yaml`                                  | —                                  |
| Pull to refresh a list                                                          | `subflows/open-friends.yaml`, `recommendations.yaml` | —                                  |
| State survives a reload                                                         | none                                                 | journey: sign in… (reload)         |

## Friends

| Feature                                   | Mobile e2e                                                  | Web e2e |
| ----------------------------------------- | ----------------------------------------------------------- | ------- |
| Search users and send a friend request    | `friends.yaml`, `rating-notes.yaml`, `recommendations.yaml` | —       |
| Accept an incoming request in the app     | `friend-requests.yaml`                                      | —       |
| Decline a request, or cancel a sent one   | `friend-requests.yaml` (declines only)                      | —       |
| Remove a Friend                           | `friend-requests.yaml`                                      | —       |
| See a Friend's activity                   | `friends.yaml`                                              | —       |
| Hidden activity shows as hidden           | `friends.yaml`                                              | —       |
| A Friend never reads your rating note     | `rating-notes.yaml`                                         | —       |
| A Friend's profile screen (`friend/[id]`) | `block.yaml` (opens it)                                     | —       |
| Block someone from their profile screen   | `block.yaml` (a Friend)                                     | —       |
| Blocked User gone from Friends and search | `block.yaml`                                                | —       |
| Unblock from Blocked people, in Profile   | `block.yaml`                                                | —       |
| Report someone from their profile screen  | `report.yaml` (a Friend)                                    | —       |
| Block from a Report's thank-you           | `report.yaml`                                               | —       |

## Recommendations

| Feature                                            | Mobile e2e             | Web e2e |
| -------------------------------------------------- | ---------------------- | ------- |
| Receive a recommendation, read its message, add it | `recommendations.yaml` | —       |
| Recommend a Media to a Friend, with a message      | `recommendations.yaml` | —       |
| Nudge about a sent recommendation, then cooldown   | `recommendations.yaml` | —       |
| Dismiss a received recommendation                  | none                   | —       |
| Empty recommendations screen                       | `deep-link.yaml`       | —       |

## NAS (Radarr and Sonarr)

| Feature                                                  | Mobile e2e          | Web e2e |
| -------------------------------------------------------- | ------------------- | ------- |
| Connect Radarr and Sonarr                                | `nas-download.yaml` | —       |
| Connection errors (bad URL, missing key)                 | none                | —       |
| Regenerate the webhook address                           | `nas-download.yaml` | —       |
| Download a Movie or a Series, choosing a Quality Profile | `nas-download.yaml` | —       |
| Download complete push (`nas-download-complete`)         | none                | —       |

## Profile settings

| Feature                                                                      | Mobile e2e                        | Web e2e                                                                                             |
| ---------------------------------------------------------------------------- | --------------------------------- | --------------------------------------------------------------------------------------------------- |
| Language, applied at once and kept on relaunch                               | `onboarding-add-title.yaml`       | `guestSignUp.e2e.ts`: a Guest’s choice holds                                                        |
| Theme (system, light, dark)                                                  | none                              | `logo.e2e.ts`: the logo follows the theme; `look.e2e.ts`: copied components' dark details follow it |
| The web's fonts, served from our own build under the Content-Security-Policy | none                              | `look.e2e.ts`                                                                                       |
| Density (comfortable, compact)                                               | none                              | —                                                                                                   |
| Notification preferences                                                     | none                              | —                                                                                                   |
| Usage statistics switch (mobile), checkbox (web)                             | none                              | none                                                                                                |
| Usage statistics question, asked once per device                             | `subflows/sign-up.yaml` (refuses) | both journeys (refuse, accept), `consentBar.e2e.ts`                                                 |
| Credit to TMDB: About row in Profile (mobile), menu (web)                    | `onboarding-add-title.yaml`       | `about.e2e.ts`                                                                                      |
| Send Feedback: row in Profile (mobile)                                       | `feedback.yaml`                   | none                                                                                                |

## Navigation and pages (web)

| Feature                                                                                                               | Mobile e2e | Web e2e                                       |
| --------------------------------------------------------------------------------------------------------------------- | ---------- | --------------------------------------------- |
| Page links: the pill from 900px, the bottom bar under it, the current page marked                                     | —          | `navigation.e2e.ts`                           |
| The top row leaves on the way down, back on the way up (web, phone)                                                   | —          | `navigation.e2e.ts`                           |
| The pill fits on one line at 900px in French; the bottom bar holds the names at 320px                                 | —          | `navigation.e2e.ts`                           |
| Every page of the main layout opens with or without a session, and never makes a Guest                                | —          | `navigation.e2e.ts`                           |
| Friends and Recommendations: the "coming to the web" page                                                             | —          | `navigation.e2e.ts`                           |
| Library: its address and link                                                                                         | —          | `navigation.e2e.ts`                           |
| Not found, inside the main layout, with a way Home                                                                    | —          | `navigation.e2e.ts`                           |
| No sideways scroll at 320, 390, 900 and 1280px on every page                                                          | —          | `navigation.e2e.ts`                           |
| Toasts and the Feedback panel clear of the bar; `scroll-padding` under the header and bar                             | —          | `navigation.e2e.ts`                           |
| Privacy policy link in the footer                                                                                     | —          | `privacy.e2e.ts`, `navigation.e2e.ts`         |
| Sign-in, sign-up, confirm, account setup and privacy: one 26px title, one yellow button, labelled fields, both themes | —          | `standalonePages.e2e.ts`                      |
| A wrong password announced as an alert                                                                                | —          | `standalonePages.e2e.ts`                      |
| No sideways scroll on account setup and a failed confirmation                                                         | —          | `standalonePages.e2e.ts`, `navigation.e2e.ts` |

## Menus, dialogs and toasts (web)

| Feature                                                                                             | Mobile e2e | Web e2e                                          |
| --------------------------------------------------------------------------------------------------- | ---------- | ------------------------------------------------ |
| Menus, dialogs and lists in the look, opened under the Content-Security-Policy                      | —          | `popups.e2e.ts`                                  |
| The Status menu, Remove, Undo and the account menu with the keyboard only                           | —          | `popups.e2e.ts`                                  |
| "Keyboard shortcuts" in the account menu: off, `/` does nothing; kept after a reload and a sign-out | —          | `shortcuts.e2e.ts`                               |
| Toasts in the Notifications region, announced in the one status region                              | —          | journey: sign in, search, Track…; send Feedback… |
| A timed toast pauses while hovered or focused; a Mark's toast replaces the one before (web)         | —          | `home.e2e.ts`                                    |

## Feedback

| Feature                                                    | Mobile e2e | Web e2e                                                      |
| ---------------------------------------------------------- | ---------- | ------------------------------------------------------------ |
| Send Feedback from the navigation's button and panel (web) | —          | journey: send Feedback with no session…; `navigation.e2e.ts` |
| Crash screen: Try again, Tell us what happened (web)       | —          | none                                                         |

## Notifications and links

| Feature                                         | Mobile e2e       | Web e2e |
| ----------------------------------------------- | ---------------- | ------- |
| `watchlinedev://` links, running and cold start | `deep-link.yaml` | —       |
| Push registration                               | none             | —       |
| A tapped push opens its screen                  | none             | —       |
| Friend request and accepted pushes              | none             | —       |
| Daily digest                                    | none             | —       |

A dash (—) means the web app doesn't have the feature. The web column was read from the test names and the route list, not from each page, so check it before relying on a dash.
