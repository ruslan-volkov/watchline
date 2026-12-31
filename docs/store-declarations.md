# Store declarations

The answers for Apple's App Privacy and Google Play's Data safety. A person copies them into the consoles. They cover the mobile app only, and must match the privacy policy (`apps/web/src/i18n/messages.privacy.*.ts`) and the description of the usage statistics switch: change the three together.

## Addresses

| Field                            | Value                                                                                                      |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Privacy policy, English listing  | `https://ostensibly.app/privacy?lang=en`                                                                   |
| Privacy policy, French listing   | `https://ostensibly.app/privacy?lang=fr`                                                                   |
| Account deletion (Google Play)   | `https://ostensibly.app/privacy?lang=en#delete-account`                                                    |
| Can part of the data be deleted? | Yes: Remove deletes a title and its Marks in the app; anything else on request to `contact@ostensibly.app` |

## Apple: App Privacy

Does the app collect data? **Yes.** Is any of it used for tracking? **No**, for every type.

| Apple's data type     | What it is here                                                                  | Purposes                     | Linked to the person |
| --------------------- | -------------------------------------------------------------------------------- | ---------------------------- | -------------------- |
| Email Address         | The account's email, also used to answer Feedback                                | App Functionality            | Yes                  |
| User ID               | The account's id and Username                                                    | App Functionality, Analytics | Yes                  |
| Device ID             | The push token                                                                   | App Functionality            | Yes                  |
| Contacts              | Friends, Friend Requests and Blocks ("social graph"); never the phone's contacts | App Functionality            | Yes                  |
| Photos or Videos      | The avatar                                                                       | App Functionality            | Yes                  |
| Other User Content    | Lists, Marks, Ratings, notes, Recommendations and messages, NAS address, Reports | App Functionality            | Yes                  |
| Customer Support      | Feedback: kind, message, reply choice                                            | App Functionality            | Yes                  |
| Search History        | Search text, sent straight to TMDB                                               | App Functionality            | No                   |
| Product Interaction   | Usage Statistics once accepted; the screen a Feedback came from                  | Analytics, App Functionality | Yes                  |
| Crash Data            | Error Reports and native crashes                                                 | App Functionality            | Yes                  |
| Other Diagnostic Data | Version, OS and Language, with Error Reports and Feedback                        | App Functionality            | Yes                  |

Everything else: not collected.

## Google Play: Data safety

- Is all data encrypted in transit? **Yes.** The app's requests to a NAS can use plain HTTP, but they go from the phone to the person's own server and nothing is collected there.
- Can people ask for their data to be deleted? **Yes**, at the address above.

| Google's data type           | What it is here                                              | Collected | Shared    | Required or optional | Purposes                                         |
| ---------------------------- | ------------------------------------------------------------ | --------- | --------- | -------------------- | ------------------------------------------------ |
| Email address                | The account's email, also used to answer Feedback            | Yes       | No        | Required             | App functionality, Account management            |
| User IDs                     | The account's id and Username                                | Yes       | No        | Required             | App functionality, Account management, Analytics |
| Photos                       | The avatar                                                   | Yes       | No        | Optional             | App functionality                                |
| Other in-app messages        | The message of a Recommendation or a Nudge                   | Yes       | No        | Optional             | App functionality                                |
| App interactions             | Usage Statistics once accepted; the screen of a Feedback     | Yes       | No        | Optional             | Analytics, App functionality                     |
| In-app search history        | Search text, sent straight to TMDB                           | Yes       | Yes, TMDB | Required             | App functionality                                |
| Other user-generated content | Lists, Marks, Ratings, notes, NAS address, Feedback, Reports | Yes       | No        | Required             | App functionality                                |
| Crash logs                   | Error Reports and native crashes                             | Yes       | No        | Required             | App functionality                                |
| Diagnostics                  | Version, OS and Language, with Error Reports and Feedback    | Yes       | No        | Required             | App functionality                                |
| Device or other IDs          | The push token                                               | Yes       | No        | Optional             | App functionality                                |

Not shared: Supabase, PostHog, Expo, Scaleway, Cloudflare and OVHcloud act for Ostensibly, which Google doesn't count as sharing.

## Our reading, where the stores don't say

- **Search text** is declared because TMDB may keep it, and as shared because TMDB doesn't act for Ostensibly. Ostensibly doesn't keep it.
- **The push token** is declared as a device id.
- **Error Reports** carry the account's id only once Usage Statistics are accepted. They are declared as linked, since some are.
- **The IP address** of a session isn't declared as a location: no place is worked out from it.
- **Feedback** follows the table decided in #416.
- **A Report** (reason, explanation, the reported User's id, and copies of their Username and of the messages of the Recommendations they sent the reporter) is declared as Other User Content, linked to both people. PostHog receives only its reason, which declares nothing new.
- **The Age Range** from Apple's Declared Age Range or Google's Play Age Signals isn't declared: it is read on the phone and never leaves it, which neither store counts as collecting. Only "let in" is kept, on the phone. Play Age Signals' own client collects nothing, Google says.

## Age

16 or older, as in the policy. Where an age law covers the person (Texas now; Utah, Louisiana and California during 2027), the mobile app's Age Check asks the store for their Age Range at launch and refuses anyone under 16.

- **App Store age rating**: describes the content and doesn't change with the Age Check, which is what holds the 16 and over minimum.
- **Google Play target audience**: groups of 16 and over only, so the Families policy doesn't apply.
- **Google Play Age signals page**: one custom minimum age, 16, so Play answers "under 16" or "16 and over" rather than its default bands.
- **Google Play Data safety**: no new data type: the Age Range stays on the phone.
