# Watchline (working name) — Product & technical plan

## Vision

"A lighter TV Time": personal tracking of the Movies and Series you watch, without the social noise. Main use: personal, plus passive sharing with a few close Friends.

## MVP scope

### Included features

- Episode-by-episode Progress tracking for Series
- History of Completed Movies + Ratings (5 stars)
- Watchlist (« À voir »)
- Timeline: upcoming releases (Episodes + Movies) grouped by how soon (Aujourd'hui / Demain / Dans X jours)
- Friends: a simple list + passive Activity (no feed, no likes/comments)
- Daily Digest: one grouped Notification a day (no real-time Notification per Media)
- Settings: display density (comfortable/dense), theme (system/light/dark), Activity privacy

### Out of scope for v1

- Social activity feed, comments, likes
- Import from Trakt/Letterboxd
- Personalised, algorithmic recommendations

## Tech stack

- **Frontend**: React Native + Expo (expo-router), TypeScript
- **Backend**: Supabase (Postgres, Auth, RLS)
- **Media data**: TMDB API (Movies + Series + Episodes + release dates, single source)
- **Notifications**: Supabase Edge Function (cron) + Expo push, Daily Digest

## Data model (Supabase)

```
USERS
  id uuid PK
  username string
  avatar_url string
  activity_visible boolean (default true)
  theme_preference enum('system','light','dark') default 'system'
  density_preference enum('comfortable','compact') default 'comfortable'
  digest_enabled boolean default true
  digest_time time

FRIENDSHIPS
  user_id uuid FK
  friend_id uuid FK
  status enum('pending','accepted')

MEDIA (TMDB cache)
  id uuid PK
  tmdb_id int
  media_type enum('movie','tv')
  title string
  poster_path string
  release_date date

WATCH_ENTRIES
  id uuid PK
  user_id uuid FK
  media_id uuid FK
  status enum('plan_to_watch','watching','completed')
  rating int (1-5, nullable)
  notes text
  started_at date
  finished_at date

EPISODE_PROGRESS
  id uuid PK
  entry_id uuid FK -> WATCH_ENTRIES
  season_number int
  episode_number int
  watched_at date
```

RLS: a User sees their own `watch_entries` + those of their accepted Friends with `activity_visible = true`, read-only.

## Design system

### Chosen visual direction

"V1 comfortable": spaced-out cards, a soft pastel palette, one clearly identifiable Status per screen. Density (comfortable/dense) and theme (light/dark) must live on the same components — no components duplicated per mode.

### Typography

Sentence case everywhere. A simple hierarchy: screen title, section title (subtle), body text, metadata (even more subtle). No need for more precision here — to be tuned visually once the app runs.

### Colours

- Each Media shows a "placeholder poster" colour until the real TMDB poster is available, assigned arbitrarily to tell items apart in a list
- Status badges use a light background + text of the same hue (never black text on a coloured background)
- Progress bars use a stronger shade of the Media's colour

### Reusable components (no exact dimensions — to be tuned in use)

- **List row** (Timeline, Watchlist): poster + Media name + subtitle that always gives context (never a bare date on its own — « sort demain », « S3E7 disponible », etc.)
- **Now Watching card**: poster with a thin Progress bar at the bottom + a Mark button overlaid (never a swipe)
- **Status badge**: a subtle pill
- **Rating**: 5 tap-to-rate stars, never prefilled, never required
- **Empty state**: icon → contextual title → one sentence explaining the value → an action button
- **Tab bar**: 4 icons (Home, Watchlist, Library, « Profil »)

## Validated UX decisions

### Marking an Episode

- Action = **direct tap** on a Mark button (never a swipe — it would clash with the horizontal scroll of the Now Watching carousel)
- Available from the Media page AND from a Mark button overlaid on the poster on Home
- **Automatic Cascade**: Marking an Episode also Marks every unwatched Episode before it
  - Gap ≤ 5 Episodes: a non-blocking toast « Épisodes X-Y marqués vus aussi · Annuler »
  - Gap > 5 Episodes: a blocking confirmation dialog (probably a mis-tap)
- Tapping a Marked Episode again Unmarks it

### Media Search & adding

- TMDB search, tap on a result → immediate Status choice (Plan to Watch / Watching / Completed)
- Moving to Completed triggers the Rating (optional, « Passer » always available)

### Status & Rating

- 3 Statuses: Plan to Watch / Watching / Completed
- 5-star Rating + free-text notes, only offered when moving to Completed, never required

### Friends

- Friend Request (no direct add), Activity invisible until Accepted
- A global `activity_visible` toggle in the « Profil » settings for Hidden Activity, from all Friends at once

### Notifications

- Daily Digest, grouped (releases of the day / next day), no real-time Notification per Media

### Display settings

- Density (comfortable/dense) and theme (system/light/dark): two independent settings, same technical mechanism (preference stored on `USERS`, applied through a React context)
- Palette built on colour tokens that switch light/dark automatically (no separate dark palette to maintain)

### Onboarding

- Screen 1: the value proposition in one sentence + 3 auth buttons (Apple / Google / e-mail via Supabase Auth)
- Screen 2: a single required field (Username), optional Avatar — no questionnaire
- Screen 3: a confirmation that pushes straight to the « Ajouter un titre » action (no empty Home without guidance)

### Empty states

- Every empty screen (Timeline / Watchlist / Library) has: icon → contextual title → one sentence explaining the value (not an apology) → an action button
- Examples of tone: « Rien à l'horizon » (Timeline), « Ta watchlist est vide » (Watchlist), « Aucun historique pour l'instant » (Library) — never a generic « Rien ici »

## MVP screens

### 1. Home / Timeline

- Sections grouped by how soon: « Aujourd'hui », « Demain », « Dans X jours » (no bare calendar dates)
- Each row tells an Aired Episode (no badge) apart from a Movie coming out (« À voir » badge)
- A Now Watching section below: horizontal scroll of cards with Progress + Mark button

### 2. Media page

- Main Status button (Plan to Watch / Watching / Completed) + « Noter » button
- For a Series being Watched: Season Progress (counter + bar)
- List of Episodes to Mark one by one, with the Cascade logic (see Flows)

### 3. Watchlist

- Filters: All / Movies / Series
- Contextual subtitle per item (« sort demain », « disponible », « S3 dès le 20 juillet »)
- Adding through Media Search

### 4. Library

- Simple counters at the top (Marked Episodes, Completed Movies, Watching) — no charts
- Sort: Recent / Top rated / A-Z
- Poster grid view with Rating

### 5. « Profil » tab

- Friends list with one-line passive Activity (« Regarde Slow horses ») — honours `activity_visible`
- Settings: density, theme, Notifications, account, sign out

## Validated flows

1. Marking an Episode (with Cascade)
2. Media Search & adding a Media
3. Onboarding (Apple/Google/e-mail auth → Username → first add)
4. Status change + Rating
5. Adding a Friend (Friend Request → Accept → Activity visible)
6. Empty states
