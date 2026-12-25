# Moving the web app onto shadcn/ui

Research for [#455](https://github.com/ruslan-volkov/watchline/issues/455), 25 December 2026. "Design values" means the colors, spacing, radii and text sizes in `packages/tokens`.

**How to read the evidence.** A link is a primary source. **(trial)** means I observed it in a throwaway Vite app outside the repo, with the web app's versions, `tailwind.config.ts`, theme file and design values, the Content-Security-Policy (CSP) from `apps/web/vercel.json` without `upgrade-insecure-requests`, `shadcn` 4.24.1, and headless Chromium. shadcn/ui was not added to this repo.

## Short answer

- **It works with our versions.** React 19.3.0, Tailwind 4.3.5 and Vite 8.4.2 need no upgrade.
- **Radix is no longer the default.** Base UI has been since July 2026. Radix is still supported, with one flag.
- **Our names collide with shadcn's.** Three collisions break the look without any error: `accent`, `border` and the named spacing. They must be settled before the first component is used.
- **The dialog, menus and toasts all have replacements.** Both toast libraries can hold a Remove until its toast closes, as ADR 0014 requires, with some settings.
- **The CSP can stay as strict as it is with Base UI.** With Radix and Sonner, the browser blocks some of their styles.
- **Biome and dependency-cruiser both fail on the generated files as they come.** The fixes are small.

## Versions and what setup adds

| Ours | Support |
| --- | --- |
| Tailwind 4.3.5 | Supported ([Tailwind v4 guide](https://ui.shadcn.com/docs/tailwind-v4)). The CLI recognised v4 even though we still load a JavaScript config through `@config` (trial). |
| React 19.3.0 | Supported ([React 19 guide](https://ui.shadcn.com/docs/react-19)). `@base-ui/react`, `radix-ui` and `sonner` all list React 19 in their npm peer dependencies. |
| Vite 8.4.2 | shadcn's own [Vite template](https://github.com/shadcn-ui/ui/blob/main/templates/vite-app/package.json) uses `vite: ^8`. |
| TypeScript 7.0.2 | The generated files type-check on both bases (trial). |

`shadcn init` in an existing app (trial) made these changes:

- **New files:** `components.json` and `src/lib/utils.ts`. Each `shadcn add` then copies source files into `src/components/ui`.
- **`src/index.css`:** about 130 lines: three imports, a `dark` variant, a theme block, light and dark variables in shadcn's own greys, and base styles for `*`, `body` and `html`.
- **Dependencies:** `@base-ui/react` (or `radix-ui`), `cn`, `class-variance-authority`, `lucide-react`, `tw-animate-css`, `shadcn`, and the Geist font, which we did not ask for.

Two things to know:

- `cn` is now [a package](https://ui.shadcn.com/docs/changelog/2026-09-cn) that replaces `clsx` and `tailwind-merge`.
- `shadcn` becomes a runtime dependency only for one CSS file. [`shadcn eject`](https://ui.shadcn.com/docs/changelog/2026-05-shadcn-eject) copies that CSS into ours and removes it. In the trial this took the install from 312 packages to 97. It can't be undone, and later CLI updates to that CSS no longer arrive ([CLI docs](https://ui.shadcn.com/docs/cli#eject)).

The [Vite guide](https://ui.shadcn.com/docs/installation/vite) asks for an `@/` import alias. See "Workspace boundaries" for why `#components/` suits this repo better.

## Radix, Base UI or React Aria

ADR 0005 says shadcn's components sit "on Radix primitives". That is no longer the default:

- [July 2026](https://ui.shadcn.com/docs/changelog/2026-07-base-ui-default): "Base UI is the default component library in shadcn/ui". Radix "is not being deprecated", gets every update, and is chosen with `-b radix`. The exception is components that exist only in Base UI. For a new project shadcn recommends Base UI.
- [React Aria](https://ui.shadcn.com/docs/changelog/2026-07-react-aria) is a third choice, with `--base aria`.
- The CLI's help also lists `ui-sdk`. I found no documentation for it.

| | Base UI | Radix |
| --- | --- | --- |
| Status in shadcn | Default, recommended for new projects | Supported |
| Toast | Its own [Toast](https://ui.shadcn.com/docs/components/base/toast). The docs' Base UI Sonner address now leads there. | [Sonner](https://ui.shadcn.com/docs/components/radix/sonner). `add toast` refuses on Radix (trial). |
| Our CSP | No blocked style, with one setting | Blocked styles on opening a dialog, menu or select |
| ADR 0005 | Needs an amendment | Matches as written |

A mix is possible: the CLI also installs Sonner in a Base UI project (trial). The `command` component uses `cmdk`, which brings in Radix's dialog whichever base is chosen (trial).

I did not test React Aria.

## Design values

shadcn components use [named CSS variables](https://ui.shadcn.com/docs/theming), so most of our colors fit. This is the mapping I tried; both themes rendered with our colors:

| shadcn variable | Our design value | Note |
| --- | --- | --- |
| `background` / `foreground` | `bg` / `textPrimary` | |
| `card`, `popover` / their `-foreground` | `surface` / `textPrimary` | |
| `primary` / `primary-foreground` | `accent` / `accentText` | 8.0:1 contrast |
| `secondary`, `muted` | `surfaceAlt` | |
| `muted-foreground` | `textSecondary` | `textMeta` is the alternative |
| `accent` / `accent-foreground` | `surfaceAlt` / `textPrimary` | Name collision, below |
| `destructive` | `danger` | Contrast problem, below |
| `border` | `border` | Name collision, below |
| `input` | `controlBorder` | Keeps the 3:1 control boundary |
| `ring` | `accentInk` | Contrast problem, below |
| `radius` | `radius` (16) | shadcn derives its other radii from this one |

**shadcn variables with no design value of ours:** `chart-1` to `chart-5`, the eight `sidebar-*` colors (they can point at the ones above) and the fonts.

**Design values with no shadcn variable:** the four Status color pairs, `star`, `starEmpty`, `success`, `overlay`, `accentInk` as a text color, `posterRadius`, the named spacing, and `typography`. They can stay as our own Tailwind names beside shadcn's. The web theme does not read `typography` today either.

### Collisions that break the look without an error

1. **`accent` means two things.** Ours is the brand yellow. shadcn's is the background of a hovered or focused item. After `init`, our `bg-accent` rendered grey instead of yellow (trial). It appears 7 times in `apps/web/src`.
2. **`border` is redefined.** `border-border` took shadcn's grey after `init` (trial). Pointing shadcn's variable at our value fixes it.
3. **Named spacing shrinks components.** Tailwind reads `max-w-sm` from `--max-width`, then `--spacing`, then `--container` ([source](https://github.com/tailwindlabs/tailwindcss/blob/v4.3.5/packages/tailwindcss/src/utilities.ts#L1078-L1080)). Our spacing defines `sm` as 8px, so shadcn's `max-w-sm` became 8px instead of 384px: the dialog was 32px wide and the Base UI toast area 8px (trial). Defining `--max-width-xs` to `--max-width-xl` fixed both (trial). Renaming our spacing would also fix it.

### Two themes

Our dark theme applies with the `.dark` class, or when the system is dark and there is no `.light` class. shadcn's `dark:` variant only looks for `.dark`. So a person on "System" with a dark computer got our dark colors but shadcn's light-only details (trial). Replacing the variant with one that follows our rule worked (trial):

```css
@custom-variant dark {
  @media (prefers-color-scheme: dark) {
    &:where(:root:not(.light), :root:not(.light) *) { @slot; }
  }
  &:where(.dark, .dark *) { @slot; }
}
```

### Contrast and shape to correct

I calculated these from the design values with the WCAG formula and the classes of the default "nova" style:

- **`link` button:** uses `primary` as text. Our yellow on the light background is 1.56:1. It should use `accentInk` (4.86:1).
- **`destructive` button:** `danger` text on a tint of itself is 4.35:1 on the light `bg` and 4.17:1 on the dark `surface`, under 4.5:1.
- **Focus ring:** drawn at 50% opacity, 2.0:1 on the light background. At full strength it is 4.86:1.
- **Radius:** 16px on nova's 32px-high buttons makes them pills.

`cn` does not know our names for spacing and radius. `cn('p-4', 'p-md')` keeps both classes, so an override may not win (trial). Colors merge correctly.

## Which component replaces what

| Today | shadcn component | What changes |
| --- | --- | --- |
| `media/Dialog.tsx` (Rating, Cascade) | `Dialog` | From the browser's `<dialog>` to a portal. Built-in close button. |
| Remove confirmation in `EntryPanel.tsx` | `AlertDialog` | Made for a confirmation that needs an answer. |
| `account/MenuPanel.tsx` | `Popover` | It holds form fields and links, so it isn't a menu. `DropdownMenu` would be wrong here. |
| `search/TrackMenu.tsx` | `DropdownMenu` | Adds arrow keys and focus return. Its choices become `menuitem`, not `button`. |
| `toast/Toaster.tsx` | `Toast` (Base UI) or `Sonner` | See below. |

The end-to-end journey finds the Cascade toast with `getByRole('status')`. Check that selector against the new toast.

## Toasts and the Undo of ADR 0014

ADR 0014 needs the Remove toast to stay until dismissed, and `remove_entry` to be sent exactly when it closes without Undo. Both libraries allow it:

| Need | Base UI Toast | Sonner 2.0.8 |
| --- | --- | --- |
| Stay open | [`timeout: 0`](https://base-ui.com/react/components/toast) | `duration: Infinity` ([source](https://github.com/emilkowalski/sonner/blob/v2.0.8/src/index.tsx)) |
| Know it closed | `onClose`, for every way of closing | `onDismiss` for the Close button, a swipe or a close from code; `onAutoClose` for the timer |
| Undo | Runs the action. **We** close the toast, and `onClose` then runs too. | Runs the action and closes. `onDismiss` does **not** run. |
| Close from code (next Remove, or a Status set) | `toast.close(id)` | `toast.dismiss(id)` |
| Close button | Included | Off unless `closeButton` is set |

I confirmed every row in the trial except the swipe, which I read in the source. With Base UI, Undo followed by `onClose` is the order `toasts.ts` already uses, and is safe because Undo has let go of the Remove by then.

What differs from ADR 0014:

- **More ways to close.** The ADR says the toast closes only on Close, Undo, the next Remove or a Status change. Base UI also closes it on Escape while focus is inside (trial), and both close it on a swipe. Each of those would send the Remove.
- **Three at a time.** Both show three toasts by default. When three newer ones arrive, the waiting Remove toast is hidden, and with Base UI it can't be focused either (trial), until one of them closes. Today every toast stays visible. Both have a setting: `limit` and `visibleToasts`.
- **Reaching Undo by keyboard.** Tab reached Undo in both (trial). Base UI also jumps to the toasts with [F6](https://base-ui.com/react/components/toast).

ADR 0014 names Sonner. Choosing Base UI's toast means amending that sentence too.

The rules in `toasts.ts` (which errors show, one Remove at a time) are ours and still needed. A smaller step is to keep that module and its tests, and change only what draws the toasts.

## Content-Security-Policy

Our policy has `style-src 'self'`, with no `'unsafe-inline'`. It blocks `<style>` elements added by scripts. Styles that React sets on an element are not affected in a client-rendered app like ours ([Base UI's CSP page](https://base-ui.com/react/utils/csp-provider) explains the difference).

| Library | Result under our policy (trial) |
| --- | --- |
| Base UI | Clean, except `Select`. `<CSPProvider disableStyleElements>` around the app removed that one. Its scrollbar-hiding rule then has to go in our CSS if wanted. |
| Radix | Blocked when a dialog, dropdown menu or select opens. The scroll lock ([source](https://github.com/theKashey/react-style-singleton/blob/master/src/singleton.ts)) and [Select](https://github.com/radix-ui/primitives/blob/main/packages/react/select/src/select.tsx) add `<style>` elements. The mouse wheel still didn't move the page behind, but the CSS that hides overflow on the page was not applied. |
| Sonner | Its whole stylesheet is blocked, so toasts are unstyled and out of place. Importing `sonner/dist/styles.css` in our CSS fixed the look. It still tries to add its own, so each page load reports two violations. |

A nonce, the usual fix, must be new for each request. We host static files, so it doesn't fit. Sonner has [an open request](https://github.com/emilkowalski/sonner/issues/826) for a version that doesn't add its stylesheet.

shadcn's Sonner file also imports `next-themes`, which we don't use. Remove that import.

The font Vite bundles is allowed by `font-src 'self'`.

## Biome

Run with our `biome.jsonc` and lint plugins on the 13 generated Base UI files (trial):

- **Formatting:** 14 of 18 files changed. `biome format --write` settles it.
- **8 errors, by hand:**
  - `dialog.tsx`: "Close" written twice as text, each caught by both the hard-coded-text rule and `noReactNativeRawText`.
  - `toast.tsx`: `aria-label="Close toast"`, caught by the hard-coded-text rule.
  - `input-group.tsx`: three accessibility rules.
- **11 warnings:** `useImportType`, fixable automatically.

The five text errors are real: that text must go through `t()` for French. Sonner's own labels ("Close toast", "Notifications") are inside the library, so no lint rule finds them; they have to be passed as props.

Other checks in `npm run check`:

- **File size:** all 13 files are under the 5,000-token limit. shadcn's `sidebar` is about 5,500 and would need splitting.
- **Comments:** the 13 files contain none, so the comment limit isn't affected (searched, not run through the script).

## Workspace boundaries

- **`@/` imports fail.** `npm run check:deps` reported `not-to-unresolvable` for each one (8 errors, trial on a copy of the repo). The rules resolve paths with the mobile app's `tsconfig.json`, where `@/` means `apps/mobile/src`. A web file and a mobile file with the same path would make this worse: the import would resolve to the mobile app.
- **`#components/` imports pass.** shadcn supports [package imports](https://ui.shadcn.com/docs/package-imports), set in `apps/web/package.json`. The CLI generated them correctly, they built, and dependency-cruiser found no violation (trial). No alias is needed in `tsconfig.json` or `vite.config.ts`.
- **Where the files go.** `apps/web/src/components/ui`. ADR 0006 keeps components in each app, so shadcn's shared `packages/ui` layout doesn't fit.
- No existing rule forbids Base UI, Radix or Sonner in `apps/web`.

## Choices left

1. **Base UI, Radix or React Aria.** The evidence favors Base UI: it is the default and the only one of the two tested that keeps the CSP clean. ADR 0005 would be amended.
2. **Base UI's Toast or Sonner.** Follows mostly from the first. Sonner means accepting two violation reports per page load, or loosening the policy.
3. **What `accent` means on the web.** Rename our yellow, or change shadcn's class in each component we copy.
4. **Spacing names.** Add the `--max-width-*` values, or rename our spacing.
5. **Escape and swipe on a Remove toast.** Turn them off, or amend ADR 0014 to accept them. I did not test turning them off. In Sonner, `dismissible: false` also disables the Close button ([source](https://github.com/emilkowalski/sonner/blob/v2.0.8/src/index.tsx)), so it isn't the way.
6. **How many toasts show at once.**
7. **`shadcn eject` or not.** Fewer packages, against automatic updates of one CSS file.
8. **Style, font and icons.** shadcn has [eight styles](https://ui.shadcn.com/docs/changelog/2026-07-react-aria); I only tried nova. This belongs with the visual directions to prototype.

## Not verified

- Safari, Firefox and real phones. Everything visual was headless Chromium.
- Screen readers: how either toast is announced, compared with today's `role="status"`.
- The CLI inside this npm workspace, including what it does to the root `package-lock.json`. The trial was a standalone app.
- Our own pages with shadcn/ui, our end-to-end journey, and Jest with `#components/` imports.
- The change in bundle size.
- React Aria and `ui-sdk`.
