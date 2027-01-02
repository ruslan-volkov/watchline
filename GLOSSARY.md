# Ostensibly

A personal tracker for the movies and series a user watches, shared quietly with a few friends. Ostensibly speaks French or English, the User's **Language**; the canonical terms below are English, and each UI line gives the label a person sees in French, then in English. English copy uses American spelling and sentence case, with a term written in lowercase inside a sentence (« ta watchlist », "your watchlist").

## Language

### Media

**Media**:
A **Movie** or a **Series** as the **Catalogue** knows it. There is one per movie or series, shared by every user who tracks it; what a user thinks of it lives in their **Watch Entry**, not on the Media. UI: « titre » / "title".
_Avoid_ (outside UI copy): Title, show, item, work

**Movie**:
A **Media** watched in one sitting, with a **Release Date**. UI: « Film » / "Movie".
_Avoid_: Film

**Series**:
A **Media** made of seasons and episodes, with a **Premiere** and a **Run**. UI: « Série » / "Series".
_Avoid_: Show, TV, programme

**Catalogue**:
The outside source all **Media** details come from. A **Media**'s details always reflect the Catalogue.
_Avoid_: Provider, database, TMDB

**Release Date**:
The day a **Movie** comes out. UI: « Sortie le {date} », once out « Sorti le {date} » / "Out {date}", once out "Released {date}".
_Avoid_: Air date, launch, out date

**Premiere**:
The airing of a **Series**' first episode. UI: « Première le {date} » / "Premieres {date}".
_Avoid_: Air date, launch, debut

**Unannounced**:
A **Media** with no **Release Date** or **Premiere** yet. It isn't late, just undated. UI: « Date non annoncée » / "Date not announced".
_Avoid_: TBA, undated, unknown

**Run**:
Where a **Series** stands in its own life: **Unreleased**, **Running**, **Ended** or **Canceled**. A **Movie** has no Run.
_Avoid_: State, series status, airing status

**Unreleased**:
The **Run** of a **Series** that hasn't had its **Premiere**.
_Avoid_: Upcoming, in production, planned

**Running**:
The **Run** of a **Series** that is on air, or between seasons with more to come. UI, when nothing is dated: « Suite non datée » / "Next season not dated".
_Avoid_: Returning series, ongoing, airing

**Ended**:
The **Run** of a **Series** that finished as planned. UI: « Terminée » / "Ended".
_Avoid_: Finished, over, concluded

**Canceled**:
The **Run** of a **Series** that was stopped early. UI: « Annulée » / "Canceled".
_Avoid_: Axed, cut

**Return**:
A **Series**' next season starting after a break. UI: « Reprise le {date} » / "Returns {date}".
_Avoid_: Comeback, renewal, revival

**Media Search**:
Finding a **Media** in the **Catalogue** by name. Searching for users belongs to Friends.
_Avoid_: Lookup, find, browse

**Trending**:
The **Media** most popular in the **Catalogue** this week, shown when **Media Search** is empty. UI: « Tendances cette semaine » / "Trending this week".
_Avoid_: Discover, popular, explore

**Similar Media**:
The **Media** the **Catalogue** puts closest to another one, shown on its page. Nobody sends them, unlike a **Recommendation**. UI: « Dans le même genre » / "More like this".
_Avoid_: Recommendation, suggestion, related titles

### Watch

**Watch Entry**:
A user's relationship to one **Media**: where they are with it and what they thought of it. A user has at most one per **Media**.
_Avoid_: List item, tracking, title

**Track**:
Putting a **Media** on the user's lists at a **Status**, which creates its **Watch Entry**; a Media already tracked keeps its Status. The Status shows only once the server has confirmed it. **Add to Watchlist** is a Track at **Plan to Watch** from a **Recommendation**. UI: « Ajouter à mon suivi » / "Add to my lists", or "Add" on a button whose context is clear; « Suivre » / "Track" on the web.
_Avoid_: Add, follow, save

**Status**:
The stage a **Watch Entry** is at. Every entry has exactly one: **Plan to Watch**, **Watching**, **Completed** or **Dropped**. UI: « Statut » / "Status".
_Avoid_: State

**Plan to Watch**:
The **Status** of a **Watch Entry** the user means to watch but hasn't started. UI: « À voir » / "Plan to watch".
_Avoid_: Planned, to watch, watchlisted

**Watching**:
The **Status** of a **Watch Entry** the user has started and not yet finished. UI: « En cours » / "Watching".
_Avoid_: In progress, ongoing

**Completed**:
The **Status** of a **Watch Entry** whose **Media** the user has seen in full: a **Movie** watched to the end, or every **Episode** of a **Series** the **Catalogue** lists. Setting a Series Completed by hand **Marks** every Episode not yet Marked, so it's only possible once every Episode has **Aired**. **Marking** never takes a Series out of Completed; only **Unmark** does. UI: « Vu » / "Completed".
_Avoid_: Done, finished, watched

**Dropped**:
The **Status** of a **Watch Entry** the user stopped before the end and doesn't plan to finish. UI: « Abandonné » / "Dropped".
_Avoid_: Abandoned, quit, cancelled

**Returning**:
A **Completed** **Series** whose **Return** is dated after the user finished it. A Returning series is reopened: its entry goes back to **Watching**. A **Dropped** series is never reopened automatically; the user can still **Mark** an **Episode** to resume it.
_Avoid_: Comeback, renewed, resurfaced

**Paused**:
A **Plan to Watch** or **Watching** entry the user has set aside from the active views without deleting it, meaning to come back to it. Being paused is separate from the entry's **Status**, which it keeps. UI: « En pause » / "Paused".
_Avoid_: Snoozed, on hold, hidden

**Rating**:
The user's verdict on a **Watch Entry**, from half a star to five stars, optionally with notes. It can be given at any **Status**. UI: « Note » / "Rating".
_Avoid_: Score, review

**Library**:
All of a user's **Watch Entries**, whatever their **Status**, **Paused** or not. UI: « Bibliothèque » / "Library".
_Avoid_: Lists, collection

**Watchlist**:
The user's **Plan to Watch** entries that aren't **Paused**. UI: « Watchlist » / "Watchlist".
_Avoid_: Queue, to-watch list

**Now Watching**:
The series the user is **Watching** and hasn't **Paused**, each shown with its progress and next episode. UI: « En cours » / "Now watching".
_Avoid_: In progress, current shows

**Timeline**:
What's coming up, or came out in the last 14 days, from the **Watchlist** and **Now Watching**, grouped by how soon: « Aujourd'hui » / « Demain » / « Dans X jours », "Today" / "Tomorrow" / "In X days". A **Series** being **Watched** shows only its **Next Episode**; a **Series** on the **Watchlist** shows its **Premiere**. **Paused** entries never show. Home shows it as a list or by month: every dated title, past and future, in a grid grouped by month.
_Avoid_: Upcoming, calendar, schedule

**Catch-up**:
Things from the **Watchlist** and **Now Watching** that came out more than 14 days ago and are still unwatched, the ones that have aged out of the **Timeline**. UI: « À rattraper » / "Catch up".
_Avoid_: Backlog, overdue, missed

**Untrack**:
Taking a **Media** off the user's lists entirely, erasing its **Watch Entry** as if it had never been **Tracked**. Unlike **Dropped**, nothing is kept. UI: « Retirer de mon suivi » / "Remove from my lists"; « Ne plus suivre » / "Stop tracking" on the web.
_Avoid_: Remove, delete

### Episodes

**Season**:
A numbered part of a **Series**, made of **Episodes**.
_Avoid_: Volume

**Episode**:
One numbered instalment of a **Season**.
_Avoid_: Chapter, part, instalment

**Special**:
An **Episode** outside the numbered **Seasons**, such as a holiday episode or a one-off. It can be **Marked** like any Episode, but it's optional: it never counts toward **Progress**, **Completed** or **Returning**, and it's never part of a **Cascade**, the **Next Episode**, the **Timeline** or **Catch-up**. UI: « Épisodes spéciaux » / "Specials".
_Avoid_: Bonus, extra, season 0

**Air Date**:
The day an **Episode** is first broadcast or released.
_Avoid_: Release date, drop date

**Aired**:
An **Episode** whose **Air Date** is today or earlier. An Episode with no Air Date hasn't Aired.
_Avoid_: Released, out, available

**Mark**:
Recording that the user has watched an **Aired** **Episode**, once per Episode, with the day it was watched. Rewatches aren't counted. Marking an Episode of an untracked, **Plan to Watch** or **Dropped** **Series** makes it **Watching**. UI: « vu » / "watched".
_Avoid_: Check, tick, log, scrobble

**Unmark**:
Taking back a **Mark**. Unmarking an Episode that counts toward **Progress** on a **Completed** **Series** returns it to **Watching**; taking back a Mark on a **Special**, or on an Episode the **Catalogue** no longer lists, leaves it Completed. Unmarking every Episode leaves it Watching. UI: « Décocher » / "Unmark".
_Avoid_: Uncheck, undo

**Cascade**:
Marking an **Episode** together with every earlier unwatched one. The user is always asked first (« Celui-ci + les précédents » / "This one + the earlier ones", or « Dernier épisode vu ? » / "Last episode watched?" when a **Series** becomes **Watching** with nothing Marked); marking a whole **Season** with unwatched Episodes in earlier Seasons asks too (« Cette saison + les précédents » / "This season + the earlier ones").
_Avoid_: Bulk mark, backfill

**Progress**:
How many **Episodes** of a **Series** the user has **Marked**, out of all the Episodes the **Catalogue** lists. A Mark on an Episode the Catalogue no longer lists is kept, but doesn't count. UI: « 12/20 » / "12/20".
_Avoid_: Completion, percent

**Season Progress**:
How many **Episodes** of one **Season** the user has **Marked**, out of all the Episodes the **Catalogue** lists in it, **Aired** or not. A **Series** shown with a single Season Progress shows its **Next Episode**'s Season, or its **Progress** when it has no Next Episode. UI: « S6 · 4/6 » / "S6 · 4/6".
_Avoid_: Current season, season completion

**Next Episode**:
The first unwatched **Episode** after the furthest one the user has **Marked**, whether or not it has **Aired**. Episodes the user skipped don't come back as the Next Episode.
_Avoid_: Up next, upcoming episode

### Friends

**Friend**:
One of two users who have accepted a **Friend Request** between them. Friendship goes both ways: each sees the other's **Activity**, unless it's **Hidden Activity**.
_Avoid_: Follower, contact, connection

**Friend Request**:
An offer of friendship from one user to another, pending until the recipient answers. UI: « Demande d'ami » / "Friend request".
_Avoid_: Invite, follow request

**Accept**:
The recipient saying yes to a **Friend Request**, which makes the two users **Friends**. Only the recipient can Accept. Sending a request to someone who has already sent you one Accepts theirs.
_Avoid_: Approve, confirm

**Decline**:
The recipient saying no to a **Friend Request**. The sender isn't told and can ask again.
_Avoid_: Reject, refuse, ignore

**Cancel**:
The sender withdrawing a **Friend Request** before it's answered.
_Avoid_: Withdraw, revoke

**Unfriend**:
Either **Friend** ending the friendship. Neither is told, and either can send a new **Friend Request** later. Their **Recommendations** are hidden, and come back if they become Friends again.
_Avoid_: Remove, delete friend

**Block**:
A **User** cutting another User off: a **Friend**, someone who sent them a **Friend Request**, or someone found in **User Search**. It ends their Friendship, or deletes the pending Friend Request either way. While it stands, in both directions, neither finds the other in User Search, sends the other a Friend Request, a **Recommendation** or a **Nudge**, or sees the other's **Activity** or past Recommendations, and no **Notification** goes between them. The blocked User is never told. A **Guest** can't Block or be Blocked. UI: « Bloquer » / "Block".
_Avoid_: Ban, mute, ignore

**Unblock**:
The blocker lifting their **Block**. It doesn't bring the Friendship back: either can send a new **Friend Request**. When both Blocked each other, one Unblock leaves the other's Block standing. UI: « Débloquer » / "Unblock".
_Avoid_: Unban, unmute

**Report**:
A **User** telling Ostensibly's maker that another User breaks the rules, from that User's profile, with one reason and an optional explanation. It is about a person, unlike **Feedback**, which is about Ostensibly, and unlike an **Error Report**, which says something broke. Only the maker reads it; the reported User is never told. It keeps the reported User's **Username** and the messages of the **Recommendations** they sent the reporter as they were when it was sent. A **Guest** can't Report or be Reported. UI: « Signaler » / "Report".
_Avoid_: Flag, complaint

**Activity**:
What a user's **Friends** see of their **Watch Entries**: the **Status**, **Rating** and **Progress** of each one. **Paused** entries and Rating notes are never part of it; unpausing an entry brings it back as it is now. The most recent Activity is the latest **Mark** or **Status** change, not any edit.
_Avoid_: Feed, history, profile

**Hidden Activity**:
A user's choice to show none of their **Activity** to any **Friend**. It applies to all Friends at once. UI: « Activité masquée » / "Activity hidden" where a Friend would see it; the user's own switch says the opposite, « Activité visible » / "Visible activity".
_Avoid_: Private mode, invisible

**Username**:
The name other **Users** find someone by, unique regardless of case. Every User picks one when they join and can change it at any time. UI: « Pseudo » / "Username".
_Avoid_: Handle, nickname

**User Search**:
Finding other users by part of their **Username**, to send them a **Friend Request**. It never returns yourself.
_Avoid_: Find friends, lookup

### Recommendations

**Recommendation**:
A **Media** one user suggests to a **Friend**, optionally with a short message. There's at most one per sender, recipient and Media; recommending it again is a **Nudge**. It's sent whether or not the recipient already tracks the Media. Whether the recipient has seen it is never shown to the sender. Once sent, it can't be withdrawn. UI: « te recommande » / "recommends".
_Avoid_: Suggestion, share, tip

**Nudge**:
The sender reminding the recipient of a **Recommendation**, at most three times and once a day, optionally with a new message. It shows the Recommendation as new again. UI: « Relancer » / "Nudge".
_Avoid_: Reminder, ping, bump, resend

**Add to Watchlist**:
The recipient answering a **Recommendation** by tracking its **Media** as **Plan to Watch**. The sender is told, even when the recipient has **Hidden Activity**. UI: « Ajouter à ma liste » / "Add to Watchlist".
_Avoid_: Accept, save

**Not for Me**:
The recipient setting a **Recommendation** aside for good. The sender is never told, and later **Nudges** arrive silently. UI: « Pas pour moi » / "Not for me".
_Avoid_: Dismiss, reject, decline

### Notifications

**Notification**:
A message Ostensibly sends to every device a user is signed in on: the **Daily Digest**, a **Friend Request** received or **Accepted**, a **Recommendation** or **Nudge**, or a **Download Notification**. Each kind has its own switch; a Friend Request received and one **Accepted** share one. Endings and replies (**Decline**, **Cancel**, **Unfriend**, **Block**, **Unblock**, **Add to Watchlist**, **Not for Me**) never send one.
_Avoid_: Push, alert, ping

**Daily Digest**:
One **Notification** each morning listing the **Timeline**'s « Aujourd'hui », and nothing else: the same titles, by the same rules, with "today" being the day in the user's time zone. A **Returning** **Series** is in it when its new **Season** starts that day, because its first **Episode** is then the **Next Episode**. Being behind on a **Series** means an **Episode** airing today isn't in it. Nothing out today means no Notification. Opening it leads to the Timeline. UI: « Digest quotidien » / "Daily digest".
_Avoid_: Daily summary, briefing, newsletter

### NAS

**NAS**:
The user's own home server, which downloads **Media** for them. It runs **Radarr** for **Movies** and **Sonarr** for **Series**. Its settings follow the **User** to every device, but each service's API key is entered on each device and never leaves it. It's independent of the user's lists: **Tracking**, **Marking**, **Completed** or **Untrack** never touch it.
_Avoid_: Server, seedbox, media server

**Radarr**:
The service on the **NAS** that downloads **Movies**.

**Sonarr**:
The service on the **NAS** that downloads **Series**.

**Download Request**:
Asking the **NAS** to fetch a **Movie**, or a **Series**, **Season** or **Episode**. A whole-Series request leaves out **Specials**. UI: « Télécharger sur le NAS » / "Download to the NAS".
_Avoid_: Grab, fetch, queue

**Quality Profile**:
The quality a **Download Request** asks the **NAS** for. Each service has a default; a single request can use another. UI: « Profil de qualité » / "Quality profile".
_Avoid_: Quality, preset

**Download State**:
Where a **Media**, **Season** or **Episode** stands on the **NAS**: **Wanted** (« En attente d'une source » / "Waiting for a source"), **Queued** (« En file d'attente » / "Queued"), **Downloading** (« Téléchargement · N % » / "Downloading · N%"), **On the NAS** (« Sur le NAS » / "On the NAS") or **Partly on the NAS** (« N/M sur le NAS » / "N/M on the NAS"). Unrelated to a **Status**.
_Avoid_: Downloaded, available, ready

**Download Notification**:
The **Notification** sent when the **NAS** finishes adding something, whether or not it was requested from Ostensibly. Upgrades of a file already there say nothing. UI: « Téléchargement terminé » / "Download complete".
_Avoid_: Download alert, import notice

### Profile

**User**:
A person with an Ostensibly account. Their email is private and never shown to anyone.
_Avoid_: Account, member

**Guest**:
A person trying Ostensibly on the web without having signed up. A Guest is not a **User**: they have their own **Watch Entries** but no **Username**, **Profile** or **Friends**, and their trial lives on one browser only. Signing up turns them into a User who keeps their Watch Entries. UI: « Invité » / "Guest".
_Avoid_: Visitor, anonymous user, trial user, demo

**Profile**:
What other **Users** see of a User: their **Username** and **Avatar**. Settings aren't part of it. UI: « Profil » / "Profile".
_Avoid_: User page, bio

**Avatar**:
The optional photo on a **Profile**. Without one, the **Username**'s initial is shown instead. Anyone can see it.
_Avoid_: Picture, photo, icon

**Delete Account**:
A **User** erasing their account and everything that belongs to it, for good. An account unused for 3 years is erased the same way, 30 days after a warning by email. UI: « Supprimer mon compte » / "Delete my account".
_Avoid_: Remove, close account, deactivate

**Language**:
What Ostensibly speaks to a **User**: French or English. A new User starts in their device's or browser's language when it is one of the two, and in English otherwise. UI: « Langue » / "Language".
_Avoid_: Locale, lang, translation

**Age Check**:
At each mobile launch, before anything else, Ostensibly asks the phone whether an age law covers the person and, where one does, for their **Age Range**. Only "let in" is remembered, on the phone. A failure lets the person in and is checked again at the next launch. The web app has none. UI: « Ton âge est nécessaire » / "Your age is needed".
_Avoid_: Age verification, age gate

**Age Range**:
What the App Store or Google Play tells the app of a person's age, with 16 as the threshold: under 16, or 16 and over. It never leaves the phone: not to Supabase, **Usage Statistics** or an **Error Report**.
_Avoid_: Age, birth date

**Usage Statistics**:
What a person does in Ostensibly, recorded to improve it, only once they accept. Never their email, their searches or what they wrote. UI: « Statistiques d'usage » / "Usage statistics".
_Avoid_: Analytics, tracking, telemetry

**Error Report**:
The record that something broke in Ostensibly, sent so it can be fixed. It never holds what a person wrote, and it names the **User** or **Guest** only once they accepted **Usage Statistics**. Until then, or once they turn those off, Error Reports are anonymous, except native crashes on mobile, which then aren't sent at all. UI: « Rapport d'erreur » / "Error report".
_Avoid_: Crash log, bug report, diagnostic

**Feedback**:
What a **User** or **Guest** writes, on purpose, to tell Ostensibly's maker about a problem or an idea. Unlike an **Error Report**, it holds their own words. Only the maker reads it, and it always says who sent it. UI: « Donner mon avis » / "Send feedback".
_Avoid_: Review, support ticket, suggestion, bug report
