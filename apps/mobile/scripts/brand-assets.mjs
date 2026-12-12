// Requires rsvg-convert (brew install librsvg).
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const YELLOW = '#F5C518';
const INK = '#231A00';

const mark = (colour) => `
  <rect x="10" y="44" width="80" height="12" rx="6" fill="${colour}" fill-opacity="0.22"/>
  <rect x="10" y="44" width="48" height="12" rx="6" fill="${colour}"/>
  <rect x="53" y="32" width="10" height="36" rx="3" fill="${colour}"/>`;

const MARK_BOUNDS = { width: 80, height: 36 };

const placed = (colour, size, cx, cy) =>
  `<g transform="translate(${cx - size / 2},${cy - size / 2}) scale(${size / 100})">${mark(colour)}</g>`;

const canvas = (w, h, bg, inner) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">` +
  (bg ? `<rect width="${w}" height="${h}" fill="${bg}"/>` : '') +
  `${inner}\n</svg>\n`;

const symbol = canvas(100, 100, YELLOW, mark(INK));
const logo = canvas(
  340,
  100,
  null,
  `<rect width="100" height="100" rx="22" fill="${YELLOW}"/>${mark(INK)}` +
    `<text x="118" y="62" font-family="Inter, Arial, Helvetica, sans-serif" font-size="34"` +
    ` font-weight="600" fill="#3D2F00">Watchline</text>`,
);
writeFileSync('assets/branding/watchline-symbol.svg', symbol);
writeFileSync('assets/branding/watchline-logo.svg', logo);

const SPLASH = 1024;
const ANDROID_SPLASH_MASK_DIAMETER = (SPLASH * 2) / 3;
const SPLASH_MARK = Math.floor(
  (ANDROID_SPLASH_MASK_DIAMETER / Math.hypot(MARK_BOUNDS.width, MARK_BOUNDS.height)) * 100,
);

const targets = [
  ['icon.png', 1024, 1024, YELLOW, INK, 1024],
  // Android foreground: transparent, inside the adaptive safe zone.
  ['adaptive-icon.png', 1024, 1024, null, INK, 640],
  ['favicon.png', 64, 64, YELLOW, INK, 64],
  ['splash-light.png', SPLASH, SPLASH, null, INK, SPLASH_MARK],
  ['splash-dark.png', SPLASH, SPLASH, null, YELLOW, SPLASH_MARK],
];

const tmp = mkdtempSync(join(tmpdir(), 'watchline-brand-'));
for (const [name, w, h, bg, colour, size] of targets) {
  const src = join(tmp, name.replace('.png', '.svg'));
  writeFileSync(src, canvas(w, h, bg, placed(colour, size, w / 2, h / 2)));
  execFileSync('rsvg-convert', ['-w', String(w), '-h', String(h), src, '-o', `assets/${name}`]);
  console.log('rendered', name);
}
