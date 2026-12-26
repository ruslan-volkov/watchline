import { execFileSync } from 'node:child_process';
import { copyFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(__dirname, '..');

const YELLOW = '#F5C518';
const INK = '#231A00';

const OLD_MARK_BOUNDS = { width: 80, height: 36 };

const oldMark = (colour: string) =>
  `<rect x="10" y="44" width="80" height="12" rx="6" fill="${colour}" fill-opacity="0.22"/>` +
  `<rect x="10" y="44" width="48" height="12" rx="6" fill="${colour}"/>` +
  `<rect x="53" y="32" width="10" height="36" rx="3" fill="${colour}"/>`;

type OldDrawing = { size: number; colour: string; markSize: number };

const oldDrawing = ({ size, colour, markSize }: OldDrawing) => {
  const offset = (size - markSize) / 2;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}">` +
    `<g transform="translate(${offset},${offset}) scale(${markSize / 100})">${oldMark(colour)}</g>` +
    `</svg>`
  );
};

const SPLASH = 1024;
const ANDROID_SPLASH_MASK_DIAMETER = (SPLASH * 2) / 3;
const SPLASH_MARK = Math.floor(
  (ANDROID_SPLASH_MASK_DIAMETER / Math.hypot(OLD_MARK_BOUNDS.width, OLD_MARK_BOUNDS.height)) * 100,
);

type Image = { output: string; size: number } & ({ kitFile: string } | { svg: string });

const images: Image[] = [
  { output: 'apps/mobile/assets/icon.png', size: 1024, kitFile: 'app-icon-eight.svg' },
  { output: 'apps/mobile/assets/icon-dark.png', size: 1024, kitFile: 'app-icon-dark.svg' },
  { output: 'apps/mobile/assets/icon-tinted.png', size: 1024, kitFile: 'app-icon-tinted.svg' },
  {
    output: 'apps/mobile/assets/adaptive-icon.png',
    size: 1024,
    kitFile: 'android-icon-foreground.svg',
  },
  {
    output: 'apps/mobile/assets/adaptive-icon-themed.png',
    size: 1024,
    kitFile: 'android-icon-themed.svg',
  },
  { output: 'apps/mobile/assets/favicon.png', size: 64, kitFile: 'app-icon-solid.svg' },
  { output: 'apps/web/public/favicon-32.png', size: 32, kitFile: 'app-icon-solid.svg' },
  { output: 'apps/web/public/apple-touch-icon.png', size: 180, kitFile: 'app-icon-eight.svg' },
  {
    output: 'apps/mobile/assets/splash-light.png',
    size: SPLASH,
    svg: oldDrawing({ size: SPLASH, colour: INK, markSize: SPLASH_MARK }),
  },
  {
    output: 'apps/mobile/assets/splash-dark.png',
    size: SPLASH,
    svg: oldDrawing({ size: SPLASH, colour: YELLOW, markSize: SPLASH_MARK }),
  },
];

for (const image of images) {
  const size = String(image.size);
  const args = ['-w', size, '-h', size, '-o', join(root, image.output)];
  if ('kitFile' in image)
    execFileSync('rsvg-convert', [...args, join(root, 'brand', image.kitFile)]);
  else execFileSync('rsvg-convert', args, { input: image.svg });
  console.log('rendered', image.output);
}

const copies = [
  { kitFile: 'app-icon-solid.svg', output: 'apps/web/public/favicon.svg' },
  { kitFile: 'logo-on-light-amber.svg', output: 'apps/mobile/assets/logo-on-light-amber.svg' },
  {
    kitFile: 'logo-on-dark-transparent.svg',
    output: 'apps/mobile/assets/logo-on-dark-transparent.svg',
  },
  ...[
    'logo-on-light-amber.svg',
    'logo-on-light-amber-small.svg',
    'logo-on-dark-transparent.svg',
    'logo-on-dark-transparent-small.svg',
  ].map((kitFile) => ({ kitFile, output: `apps/web/public/${kitFile}` })),
];

for (const { kitFile, output } of copies) {
  copyFileSync(join(root, 'brand', kitFile), join(root, output));
  console.log('copied', output);
}
