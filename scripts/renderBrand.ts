import { execFileSync } from 'node:child_process';
import { copyFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(__dirname, '..');

type Box = { x: number; y: number; width: number; height: number };

const readKit = (kitFile: string) => {
  const svg = readFileSync(join(root, 'brand', kitFile), 'utf8');
  const parts = /<svg[^>]*viewBox="0 0 ([\d.]+) ([\d.]+)"[^>]*>([\s\S]*)<\/svg>/.exec(svg);
  if (!parts) throw new Error(`brand/${kitFile} has no viewBox starting at 0 0`);
  return { width: Number(parts[1]), height: Number(parts[2]), shapes: parts[3] };
};

type Drawing = ReturnType<typeof readKit>;

const heightAt = (drawing: Drawing, width: number) => (width * drawing.height) / drawing.width;

const place = ({ width, height, shapes }: Drawing, box: Box) =>
  `<svg x="${box.x}" y="${box.y}" width="${box.width}" height="${box.height}" viewBox="0 0 ${width} ${height}">${shapes}</svg>`;

const SMALL_LETTER_HEIGHT_IN_KIT = 32;
const SPLASH_SMALL_LETTER_HEIGHT = 24;
const SPLASH_GAP = 24;

const SPLASH_MARK_WIDTH = 170;

const splashDrawings = {
  light: {
    mark: readKit('symbol-on-light-amber-eight.svg'),
    word: readKit('wordmark-aubergine.svg'),
  },
  dark: { mark: readKit('symbol-eight.svg'), word: readKit('wordmark-yellow.svg') },
};

type Mode = keyof typeof splashDrawings;

const centred = (points: number, width: number) => (points - width) / 2;

const splashCanvas = (points: number, content: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${points} ${points}">${content}</svg>`;

const androidSplash = (mode: Mode, points: number) => {
  const { mark } = splashDrawings[mode];
  const width = SPLASH_MARK_WIDTH;
  const height = heightAt(mark, width);
  return splashCanvas(
    points,
    place(mark, { x: centred(points, width), y: centred(points, height), width, height }),
  );
};

const iosSplash = (mode: Mode, points: number) => {
  const { mark, word } = splashDrawings[mode];
  const width = SPLASH_MARK_WIDTH;
  const height = heightAt(mark, width);
  const wordWidth = (word.width * SPLASH_SMALL_LETTER_HEIGHT) / SMALL_LETTER_HEIGHT_IN_KIT;
  const wordHeight = heightAt(word, wordWidth);
  const top = centred(points, height + SPLASH_GAP + wordHeight);
  return splashCanvas(
    points,
    place(mark, { x: centred(points, width), y: top, width, height }) +
      place(word, {
        x: centred(points, wordWidth),
        y: top + height + SPLASH_GAP,
        width: wordWidth,
        height: wordHeight,
      }),
  );
};

const IOS_SPLASH_POINTS = 240;
const IOS_LARGEST_SCALE = 3;
const ANDROID_SPLASH_POINTS = 288;
const ANDROID_LARGEST_SCALE = 4;

const splashImages = (['light', 'dark'] as const).flatMap((mode) => [
  {
    output: `apps/mobile/assets/splash-ios-${mode}.png`,
    size: IOS_SPLASH_POINTS * IOS_LARGEST_SCALE,
    svg: iosSplash(mode, IOS_SPLASH_POINTS),
  },
  {
    output: `apps/mobile/assets/splash-android-${mode}.png`,
    size: ANDROID_SPLASH_POINTS * ANDROID_LARGEST_SCALE,
    svg: androidSplash(mode, ANDROID_SPLASH_POINTS),
  },
]);

const EMAIL_LOGO_WIDTH = 262;
const EMAIL_LARGEST_SCALE = 3;
const emailLogoWidth = EMAIL_LOGO_WIDTH * EMAIL_LARGEST_SCALE;

type Image = { output: string; size: number; height?: number } & (
  | { kitFile: string }
  | { svg: string }
);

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
    output: 'apps/web/public/email-logo.png',
    size: emailLogoWidth,
    height: Math.round(heightAt(readKit('logo-on-aubergine.svg'), emailLogoWidth)),
    kitFile: 'logo-on-aubergine.svg',
  },
  ...splashImages,
];

for (const image of images) {
  const height = image.height ?? image.size;
  const args = ['-w', String(image.size), '-h', String(height), '-o', join(root, image.output)];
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
