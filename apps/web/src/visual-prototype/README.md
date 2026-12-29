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
| B   | `directions/marquee`   | The logo's aubergine is the ground. A cinema at night.                  |
| C   | `directions/programme` | A printed festival programme: cream paper, aubergine ink, Fraunces.     |
| D   | `directions/orbit`     | The dotted spiral is the grammar: dots, circles and the logo's colours. |
| E   | `directions/console`   | A quiet, dense tool: side navigation, tables, a Media panel.            |
| F   | `directions/matinee`   | Light first, warm and soft: the amber-to-pink fade on cream.            |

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
| I   | `directions/week`      | F's softness with D's dots: Home is led by a strip of days, each a dot sized by its count. |
| –   | `console-mode`         | E as a layout mode, drawn in the Matinee and Orbit looks (`skin-matinee`, `skin-orbit`).    |

Everything above still holds for a round 2 direction, plus:

- **Several releases on one day** must look intended. The switcher's `busy days` button (`busy=1`, and
  `--busy` in `shoot.mjs`) puts five releases on today and three on one day in February; without it the data already has
  three Series with an Episode out today and two in 4 days. Nothing may
  rank same-day titles by size or pick one of them silently: a person must see how many there are
  and reach each one's Mark. Check Home as a list and as a month, with and without `busy days`.
- **The Media page is F's** (`directions/matinee/Media.tsx`): the poster and the entry as one sticky
  column on the left; title, facts, overview and Seasons on the right; Seasons fold, the one in
  progress open, with "Open all"; under 900px it stacks. Redraw it in your look, don't re-lay it out.
- **Console mode**: the account menu has a "Layout" choice, Standard or Console. Console calls
  `set({ mode: 'console' })`; `main.tsx` then shows `console-mode` in place of the direction, and keeps
  `mode` in the address from page to page. Console mode's own account menu switches back with
  `set({ mode: '' })`.
- Round 1's folders stay as they are: copy from them, don't edit them.
