# Prototype: the visual directions of the web app

Throwaway, for [Prototype the visual directions of the web app](https://github.com/ruslan-volkov/watchline/issues/459).
Never merged.

The same pages in the current brand (A, the control) and in five other looks, each drawn from the
Ostensibly logo's art direction (`brand/README.md`). The person flips between them and picks one, or
takes parts of several.

## Run it

In `apps/web`:

- `npm run prototype:visual` opens the switcher on port 5203. Arrow keys change direction.
- `npm run prototype:visual:shoot -- D` takes screenshots of direction D (see `shoot.mjs` for its flags).

## The directions

| Key | Folder                 | The idea                                                                |
| --- | ---------------------- | ----------------------------------------------------------------------- |
| A   | `directions/control`   | Today's shared design values on the agreed structure. Nothing new.      |
| E   | `directions/console`   | A quiet, dense tool: side navigation, tables, a Media panel.            |

B Marquee, C Programme, D Orbit, F Matinee and I Week were dropped by the person in round 3; their
code is in the branch's history (commit `aa20195` and before).

## What every direction must do

A direction is one folder: `index.tsx` (default export, the whole app: navigation, pages, footer) and
`style.css`. It shares **only** `kit.tsx` with the others. Don't import from `structure-prototype/`
or from another direction, and don't edit files outside your folder: other people are building the
other directions in this same checkout at the same time.

### Pages and their address

The address is `useNav()`: `page`, `q` (the query), `go(page, q?)`, `set(q)` and `toast(text, undo?)`.
Use these names, so the switcher's buttons and the screenshot script land on the right state:

| `page`                       | `q`                                                                                                                           |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `home`                       | `view`: `list` (default) or `month`                                                                                           |
| `lists`                      | `list`: `now` (default), `plan`, `completed`, `dropped`, `paused`, `all`; `sort`; `as`: `table` or `posters` if you keep both |
| `media`                      | `id`                                                                                                                          |
| `search`                     | `q`: the text typed. Empty shows Trending.                                                                                    |
| `friends`, `recommendations` | A short "On the phone app for now, and coming to the web" page.                                                               |

### Already decided: keep it

These come from the two earlier prototypes. A direction may restyle and rearrange them, not drop them.

- **Home** is led by the Timeline. As a list: "Out now" (what has aired or come out, with Mark and
  Progress) then "Coming up". Catch-up is secondary: a few titles and "Show all". As a month: a year
  line on a desktop (twelve months across, posters under each month with the day on them), shelves by
  month at a phone's width, and no Catch-up.
- With no entries at all (`new person` in the switcher), Home shows Trending and a line inviting the
  person to add something.
- **Lists** is one page with six views, each with its count, Now watching first. A row's Status can
  be changed from the row. Sorting exists.
- **Media** shows the poster, the facts, the overview, the entry (Status, Progress, next Episode,
  Rating, notes, Pause, Remove) and, for a Series, every Season with a checkbox per Episode. With no
  entry, the main action is adding it.
- **Remove** never asks first: it removes and the toast offers Undo (`useEntry(item).remove()`).
- The navigation reaches Home, Lists, Friends, Recommendations, Media Search, Send feedback and the
  account menu, shows the two counts (`navCounts`) on Friends and Recommendations, and names the
  current page. A privacy policy link sits in the footer.
- The logo comes from the files in `logoFiles` or from `<Mark>`; the name is never set as live text.

The earlier prototypes chose top tabs on a desktop and a bottom bar with icons and names under 900px.
**A direction may propose another navigation** if its look asks for one, and says so in its notes.

### Open: answer it your way

Each direction takes its own position on these, the more different from the others the better:

1. Lists: a table, posters, or a switch between the two.
2. The Media page's layout, and whether Seasons fold.
3. Where the Library's counters go (`counters()`: Movies, Series, Episodes, average Rating).

### Rules

- Both themes: `html` has the class `light` or `dark`. Every direction is drawn in both, even if one
  is clearly its home.
- Every direction works from 320px to 1440px with no sideways scrolling and every action reachable.
  Only the desktop needs to be beautiful; a phone's width needs to work.
- Contrast: body text at least 4.5:1, large text and the edges of controls at least 3:1, and a
  visible focus ring of at least 3:1 against what is around it on every control, in both themes.
  Compute the ratios, don't guess.
- Controls are real: `<button>`, `<a>`, `<select>`, `<input>`, with a name a screen reader can say.
  Nothing works by hover alone.
- Every rule in `style.css` starts with `.dir-<your folder name>` (dark: `.dark .dir-<name>`). The
  stylesheet stays loaded when the person switches direction, so an unscoped rule leaks into the
  others. Paint your own ground on your root element (`min-height: 100dvh`).
- Colours, type, radii and spacing are yours: define them as CSS variables in `style.css`. Don't use
  the shared design values (`bg-bg`, `text-textPrimary`, `px-md`, `rounded`: those are direction A).
  Tailwind's plain utilities and arbitrary values (`grid`, `gap-4`, `text-[15px]`,
  `bg-[var(--ground)]`, `min-[900px]:`) are available.
- Fonts: load them with `@import url(...)` from Google Fonts as the first line of `style.css`.
  Fraunces is the logo's typeface.
- Posters are the only pictures (`item.poster`, 2:3, sometimes `null`: draw a fallback).
- English only, no translation. No tests. Mutations go through `useEntry` and stay in memory.
- Restyle the toast with `.dir-<name> .proto-toast` (its markup is in `main.tsx`).
- Start `index.tsx` with a comment: the idea in two lines, then your answers to the three open
  questions and any change to the navigation.

## Round 2

The person liked D and F, prefers F's Media page, liked E as a mode to switch to in Settings, and
asked what happens when several things come out on the same day.

| Key | Folder                 | The idea                                                                                   |
| --- | ---------------------- | ------------------------------------------------------------------------------------------ |
| G   | `directions/matinee2`  | F, grown up: "Tonight" holds everything out today, and same-day releases are grouped.      |
| H   | `directions/orbit2`    | D with F's Media page; on the spiral a dot is a day, not a title.                          |
| –   | `console-mode`         | E as a layout mode, drawn in the Matinee and Orbit looks (`skin-matinee`, `skin-orbit`).    |

Everything above still holds for a round 2 direction, plus:

- **Several releases on one day** must look intended. The switcher's `busy days` button (`busy=1`, and
  `--busy` in `shoot.mjs`) puts five releases on today and three on one day in February; without it the data already has
  three Series with an Episode out today and two in 4 days. Nothing may
  rank same-day titles by size or pick one of them silently: a person must see how many there are
  and reach each one's Mark. Check Home as a list and as a month, with and without `busy days`.
- **The Media page is F's** (now only in `directions/matinee2/Media.tsx` and `directions/orbit2/Media.tsx`): the poster and the entry as one sticky
  column on the left; title, facts, overview and Seasons on the right; Seasons fold, the one in
  progress open, with "Open all"; under 900px it stacks. Redraw it in your look, don't re-lay it out.
- **Console mode**: the account menu has a "Layout" choice, Standard or Console. Console calls
  `set({ mode: 'console' })`; `main.tsx` then shows `console-mode` in place of the direction, and keeps
  `mode` in the address from page to page. Console mode's own account menu switches back with
  `set({ mode: '' })`.
- Round 1's folders stay as they are: copy from them, don't edit them.

## Round 3

The person chose **Orbit II's look** (H), is not sure about Home and Lists, finds Matinee II's Home
"ok" without the mark in its hero and without the huge "Tonight", likes "More like this", and asked
for five more options. So the look, the navigation and the Media page are now fixed, and only Home
and Lists vary.

| Key | Folder               | Home                                                         | Lists                                         |
| --- | -------------------- | ------------------------------------------------------------ | --------------------------------------------- |
| J   | `directions/agenda`  | Matinee II's Home, quiet, in Orbit II's look.                | Posters first, rows behind a switch.          |
| K   | `directions/shelves` | Sideways shelves of posters: today, this week, later.        | A shelf per Status, a wall inside one.        |
| L   | `directions/board`   | Columns side by side: Catch-up, Out now, This week, Later.   | A column per Status, a table behind a switch. |
| M   | `directions/split`   | Two panes: a dense agenda and the chosen title beside it.    | A sortable table and the same pane.           |
| N   | `directions/bento`   | A dashboard of tiles: today, the week, Catch-up, counters.   | A rail of views on the left, a wall beside.   |

How a round 3 option is built:

- Its wrapper has the classes `dir dir-orbit2 dir-<folder>`, so **all of H's CSS applies**: its
  variables (`--ground`, `--card`, `--tint`, `--ink`, `--ink2`, `--edge`, `--line`, `--fade-out`,
  `--fade-mid`, `--fade-in`, `--ring`, `--chosen`, `--on-chosen`, `--raspberry-ink`), its `.o-night`
  and `.o-base` blocks, its fonts (Gabarito for headings, Figtree for text, Fraunces italic for the
  few accents) and every `o-` class.
- `index.tsx` is already written: H's `Shell` (navigation, Media, Media Search, footer) around the
  folder's own `Home.tsx` and `Lists.tsx`. Those two files and `style.css` are the work.
- **Read `directions/orbit2/`, import from it, never edit it** (nor `kit.tsx`, `main.tsx` or another
  option's folder: five options are being built at once in this checkout). Import its parts
  (`Poster`, `MediaLink`, `MarkButton`, `StatusSelect`, `MoreMenu`, `ProgressDots`, `RatingDots`,
  `Switch`, `Heading`, `Count`, `Icon`, `TitleRow`, `fade`, `vars` from `../orbit2/parts`) and, from
  `../orbit2/Home`, `Months` (Home as months, the whole page), `TimelineSwitch`, `EmptyHome`, `byDay`
  and `Day`. If a part must differ, copy it into your folder under a new name.
- New rules go in the folder's `style.css`, every one under `.dir-<folder>` (dark: `.dark
  .dir-<folder>`), with class names prefixed by the folder's first letter and a dash twice over
  (`.dir-agenda .ja-…`, `.dir-shelves .ks-…`, `.dir-board .lb-…`, `.dir-split .ms-…`, `.dir-bento
  .nb-…`) so nothing collides with `o-`. Use H's variables for every colour; a new colour needs its
  contrast computed, in both themes.
- Home has **no logo mark as decoration and no display-size word**: the largest type on Home is
  H's `.o-h1`. `new person` shows `EmptyHome`; `view=month` shows `Months` unless the option's idea
  gives the months another shape.
- Everything in "Already decided", "Rules" and round 2's "Several releases on one day" still holds.
  The default data has three Series out today and two in 4 days; `busy days` makes it five today.
- Lists still answers: table, posters or a switch; where the counters go (`counters()`).

## Round 4

The person chose **J Agenda** for Home and Lists, keeps Console as a layout mode, and gives the web
its own design values. Then: "can you build J Agenda with different looks?" So the pages are now
fixed (J's Home and Lists, H's navigation and Media page) and only the look varies.

| Key | Folder          | The look                                                                               |
| --- | --------------- | -------------------------------------------------------------------------------------- |
| J   | (Orbit II)      | The baseline: aubergine pill, yellow for the chosen thing, dots, Gabarito.             |
| O   | `looks/matinee` | Light, warm and soft: cream, white cards, the amber-to-pink fade as the accent.        |
| P   | `looks/ink`     | A quiet tool: near-black on cream, hairlines, small radii, yellow for one action only. |
| Q   | `looks/sticker` | Bold and playful: thick outlines, hard shadows, flat fills in the logo's colours.      |
| R   | `looks/berry`   | Raspberry leads: a white ground, aubergine ink, raspberry as the one accent.           |
| S   | `looks/glow`    | Atmosphere: a soft wash of the fade, translucent cards, a frosted navigation.          |

How a look is built:

- **A look is one stylesheet**, `looks/<name>/style.css`. Its `index.tsx` re-exports J and is
  already written. The markup cannot change: no edits to `directions/`, `kit.tsx` or `main.tsx`
  (five looks are being built at once). Pseudo-elements are allowed.
- The wrapper has the classes `dir dir-orbit2 dir-agenda look-<name>`. **Every rule starts with
  `.dir.look-<name>`** (dark: `.dark .dir.look-<name>`): two classes, so it beats the
  `.dir-orbit2 …` and `.dir-agenda …` rules it overrides whatever order the stylesheets load in.
- Start from the variables. H defines its colours on `.dir-orbit2` and `.dir-orbit2 .o-base`
  (a light ground), and on `.dark .dir-orbit2`, `.dir-orbit2 .o-night` and `.dark .dir-orbit2
  .o-base` (an aubergine ground): see the top of `directions/orbit2/style.css`. Redefine them for
  the same five places, then restyle what the variables do not reach: type, radii, shadows,
  outlines, the navigation, the tabs, the cards, the Mark button, the Status control and its open
  list, the More and account menus, Progress dots, Rating, the date rail, the toast, the Media page.
- The look's first comment lists **its design values** (colours with their contrast, type, radii,
  shadows): the web gets its own, so this list is what would be adopted.
- Still binding: both themes; 320px to 1440px with no sideways scrolling; contrast computed (text
  4.5:1, large text and control edges 3:1, a focus ring of 3:1 on every control); no logo mark as
  decoration, no display-size word, no picture or pattern behind the poster on the Media page; the
  logo itself comes from the existing files (a look may switch which one shows with CSS).
- Fonts: `@import url(...)` from Google Fonts as the first line.

## The verdict

**J**: Orbit II's look with Agenda's Home and Lists. The web gets its own design values; Console stays
as a layout mode. The full answer is on
[the ticket](https://github.com/ruslan-volkov/watchline/issues/459).
