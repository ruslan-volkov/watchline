# Ostensibly: name and logo

These SVG files are the logo's only source. `npm run brand`, from the repo root, renders the apps'
images from them (`scripts/renderBrand.ts`; needs `rsvg-convert`, from `brew install librsvg`). To
change an image, change its source or the script, never the PNG.

## The name

- In a sentence, under the icon and in the stores: **Ostensibly**, with a capital O.
- In the written logo: lowercase **ostensibly**. No comma, no added dot, nothing after it.

## The mark

A dotted spiral of two arms, half a turn apart. One arm fades from the app's yellow through
amber to pink; the other is raspberry. It sits on aubergine.

There are three drawings of the same spiral. Which one to use depends only on the size a person
sees, not on device pixels:

| Drawing           | As an icon (in its tile) | As the mark alone (no tile) |
| ----------------- | ------------------------ | --------------------------- |
| Eight dots a side | 48 pixels and up         | 40 pixels wide and up       |
| Seven dots a side | 24 to 47 pixels          | 20 to 39 pixels wide        |
| Solid, no dots    | 16 to 23 pixels          | under 20 pixels wide        |

The iPhone icon is the exception: it is the eight-dot drawing at every size, because Expo takes one
picture and iOS scales it.

A browser tab shows its icon at 16 pixels, so both tab icons, the SVG and the 32-pixel PNG for sharp
screens, are the solid drawing.

### How it is built

Everything is on a 100-unit square tile with its centre at (50, 50), y running down.

- **The spiral.** The outermost dot of arm one sits at 352 degrees (just above the
  horizontal, on the right). Each next dot is 36 degrees further round, anticlockwise on
  screen, and 1.2 times closer to the centre. Arm two is arm one turned half a turn about
  the centre.
- **Eight a side**: outermost dot centre 30 units from the centre; every dot's radius is 0.30 of
  its distance from the centre, so the outermost radius is 9. The mark fills 77% of the tile's
  width.
- **Seven a side**: outermost dot centre 34.5 units out. The radius runs evenly from
  0.30 of the distance at the outermost dot to 0.34 at the innermost, so the outer
  dots keep the same air as the eight-dot drawing and the inner ones are a touch heavier. Fills
  89% of the tile's width.
- **Solid**: the same curve over half a turn a side (5 dot-steps), starting 32 units
  out and 0.36 of the distance thick each way. One closed outline per arm: two edges
  that are themselves spirals, a round head and a round tip.

### The Android icon

Android cuts the icon to the launcher's own shape. On its 108-unit canvas only a circle 66 across,
in the middle, is never cut. The eight-dot mark, used at every size as on the iPhone, is scaled so
that its farthest dot edges, 39 units from the centre of the 100-unit tile, sit on a circle 56
across. It then takes the same share of the visible icon as on the iPhone, 78%.

- **Foreground**: the colours for aubergine, on transparency. The aubergine behind it is
  `backgroundColor` in `apps/mobile/app.json`.
- **Themed layer** (Android 13 and later): the launcher drops the colours and paints the layer in
  one of its own. The raspberry arm is at 45% alpha so that it comes out lighter. A launcher that
  ignores alpha shows both arms the same.

### The splash screens

Drawn by the script from the files below, eight dots a side, one image per platform and mode. The
grounds are the logo's cream and aubergine, set in `apps/mobile/app.json`.

|       | Ground    | iPhone                                  | Android              |
| ----- | --------- | --------------------------------------- | -------------------- |
| Light | Cream     | the amber mark, aubergine word under it | the amber mark alone |
| Dark  | Aubergine | the mark, yellow word under it          | the mark alone       |

The mark has no tile and is 170 points wide everywhere. The word's small letters are 24 points
high, 24 points under the mark. Android cuts its 288-point image to a circle 192 across. The mark
fits inside it: its farthest edges are 85 points from the centre, against 96.

## Colours

|            | Hex       | Used for                                                            |
| ---------- | --------- | ------------------------------------------------------------------- |
| Aubergine  | `#2B1433` | the logo's ground, the tile, the writing on light grounds           |
| Yellow     | `#F5C518` | the app's own accent; outermost dot and the writing on dark grounds |
| Raspberry  | `#E0457B` | the second arm                                                      |
| Amber      | `#FEA121` | the middle of the fade                                              |
| Pink       | `#F9318D` | the end of the fade, at the centre                                  |
| Near-black | `#141210` | the app's dark ground                                               |
| Cream      | `#FBFAF8` | the app's light ground                                              |

**The fade on aubergine and dark grounds**, outermost dot first:

- Eight a side: `#F5C518`, `#F8B91B`, `#FBAD1E`, `#FEA121`, `#FD853C`, `#FC6957`, `#FA4D72`, `#F9318D`
- Seven a side: `#F5C518`, `#FAB31C`, `#FEA121`, `#FD853C`, `#FC6957`, `#FA4D72`, `#F9318D`
- Solid: `#F5C518` and `#E0457B` only

**The iPhone's dark and tinted icons** are the eight-dot icon with other colours, nothing moved:

- Dark: the same fade and raspberry, on a filled ground of our own, a deeper aubergine `#1A0B20`.
- Tinted: grays on black, which iOS tints. The fading arm, outermost first: `#FFFFFF`, `#F4F4F4`, `#E9E9E9`, `#DEDEDE`, `#D4D4D4`, `#C9C9C9`, `#BEBEBE`, `#B3B3B3`.
  The other arm: `#808080`.

**The fade on light grounds with no tile** (amber), outermost first:

- Eight a side: `#DF7B00`, `#E4730B`, `#E96C15`, `#EE6420`, `#F1573B`, `#F44A56`, `#F63E72`, `#F9318D`
- Seven a side: `#DF7B00`, `#E67010`, `#EE6420`, `#F1573B`, `#F44A56`, `#F63E72`, `#F9318D`
- Solid: `#DF7B00` and `#E0457B` only
- The raspberry arm is unchanged.

**One colour:** every dot `#2B1433`.

Contrast (WCAG ratio, computed): yellow on aubergine 10.3 to 1; yellow on white
1.6 to 1, which is why it is not used on light grounds without the tile; the palest
amber dot on white 3.0 to 1; raspberry on white 4.0 to 1; aubergine on white
16.8 to 1. On the app's cream the yellow is at 1.6 to 1 and the palest amber dot at
2.9 to 1.

## The written logo

- **Typeface:** Fraunces SemiBold Italic, weight 600, letter-spacing -0.01 em.
- **The word is drawn as outlines**, kerning on, so no font is needed to show the logo.
- **Layout:** the mark is 2.875 times as wide as the small letters are high. The gap from the
  mark to the first letter's origin is 0.75 of that height. The mark is centred on the middle of
  the small letters. In its tile, the tile is 2.75 heights square with a corner radius of 22.5%
  of its side. In the logo files one small-letter height is 32 units.
- **Colours:** yellow writing on aubergine and on near-black; aubergine writing on light grounds.
- **Smallest size:** about 20 pixels high.
- **Small:** when the mark in the logo ends up under 40 pixels wide (or its tile under 48), use
  the `-small` files, which carry the seven-a-side drawing.

### The typeface's licence

Fraunces is under the [SIL Open Font License 1.1](https://raw.githubusercontent.com/google/fonts/main/ofl/fraunces/OFL.txt).
It asks nothing of a logo shipped as outlines. Its conditions are on the font files, and it says: "The
requirement for fonts to remain under this license does not apply to any document created using the
Font Software." The licence's own [FAQ](https://openfontlicense.org/ofl-faq/) (1.1 to 1.1.2) names
logos, and says no permission or credit is needed. Shipping the font file itself would be different:
its copyright notice and licence would have to go with it.

## Light grounds

1. **The rule:** the mark stays in its aubergine tile and the writing is aubergine
   (`logo-on-light-tile.svg`). It is the only version that keeps the app's yellow.
2. **Where no tile is wanted** (the light splash screen, the sign-in screens, a web header, a
   letterhead): the amber version (`symbol-on-light-amber-*.svg`, `logo-on-light-amber.svg`).
3. **One colour** (a stamp, single-colour print) and nowhere else: all aubergine
   (`symbol-one-colour-*.svg`). The two arms run together in this version.

## The files

| File                                 | What it is                                                                     |
| ------------------------------------ | ------------------------------------------------------------------------------ |
| `symbol-eight.svg`                   | The mark alone, eight dots a side, for aubergine and dark grounds              |
| `symbol-seven.svg`                   | The mark alone, seven dots a side, for aubergine and dark grounds              |
| `symbol-solid.svg`                   | The mark alone, solid, for aubergine and dark grounds                          |
| `app-icon-eight.svg`                 | App icon, eight dots a side: full square                                       |
| `app-icon-seven.svg`                 | App icon, seven dots a side: full square                                       |
| `app-icon-solid.svg`                 | App icon, solid: full square                                                   |
| `app-icon-dark.svg`                  | App icon for an iPhone set to dark icons: full square                          |
| `app-icon-tinted.svg`                | App icon for an iPhone set to tinted icons, in grays: full square              |
| `android-icon-foreground.svg`        | Android icon, eight dots a side: the mark, to place on aubergine               |
| `android-icon-themed.svg`            | Android icon for themed icons: the mark's strength only, no colours            |
| `symbol-on-light-amber-eight.svg`    | The mark alone for light grounds with no tile (amber), eight dots a side       |
| `symbol-on-light-amber-seven.svg`    | The mark alone for light grounds with no tile (amber), seven dots a side       |
| `symbol-on-light-amber-solid.svg`    | The mark alone for light grounds with no tile (amber), solid                   |
| `symbol-one-colour-eight.svg`        | The mark alone in one colour (aubergine), eight dots a side                    |
| `symbol-one-colour-seven.svg`        | The mark alone in one colour (aubergine), seven dots a side                    |
| `symbol-one-colour-solid.svg`        | The mark alone in one colour (aubergine), solid                                |
| `logo-on-aubergine.svg`              | Written logo on its aubergine ground: the main one                             |
| `logo-on-near-black.svg`             | Written logo on the app's near-black ground                                    |
| `logo-on-dark-transparent.svg`       | Written logo with no ground, to place on aubergine or near-black               |
| `logo-on-dark-transparent-small.svg` | The same with the seven-a-side mark, for when the mark is under 40 pixels wide |
| `logo-on-light-tile.svg`             | Written logo for light grounds: the mark in its aubergine tile (the rule)      |
| `logo-on-light-tile-small.svg`       | The same with the seven-a-side mark, for a tile under 48 pixels                |
| `logo-on-light-amber.svg`            | Written logo for light grounds where no tile is wanted (amber)                 |
| `logo-on-light-amber-small.svg`      | The same with the seven-a-side mark, for when the mark is under 40 pixels wide |
| `wordmark-yellow.svg`                | The word alone, as outlines                                                    |
| `wordmark-aubergine.svg`             | The word alone, as outlines                                                    |

The SVG files use plain shapes with plain coordinates: no fonts, no transforms, no outside
references. `app-icon-*.svg` are full squares on a 100-unit grid, sized 1024: the phone rounds
the corners itself. `android-icon-*.svg` are on Android's 108-unit canvas. `symbol-*.svg` are
cropped to the drawing plus half a unit.
