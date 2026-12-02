// The launch splash, as the build actually sees it: the dynamic config (app.config.js)
// applied to the static config (app.json), for every build variant.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '..');

type SplashMode = { image?: string; imageWidth?: number; resizeMode?: string };
type SplashOptions = SplashMode & { dark?: SplashMode };
type ExpoConfig = { plugins?: (string | [string, unknown])[] };

const VARIANTS = [
  ['production', undefined],
  ['development', 'development'],
  ['preview', 'preview'],
] as const;

function resolveConfig(variant: string | undefined): ExpoConfig {
  const saved = process.env.APP_VARIANT;
  if (variant === undefined) delete process.env.APP_VARIANT;
  else process.env.APP_VARIANT = variant;
  try {
    const { expo } = JSON.parse(readFileSync(join(ROOT, 'app.json'), 'utf8'));
    const dynamic: (ctx: { config: ExpoConfig }) => ExpoConfig = require('../app.config');
    return dynamic({ config: expo });
  } finally {
    if (saved === undefined) delete process.env.APP_VARIANT;
    else process.env.APP_VARIANT = saved;
  }
}

function splashOptions(config: ExpoConfig): SplashOptions {
  const entry = config.plugins?.find((p) => Array.isArray(p) && p[0] === 'expo-splash-screen');
  if (!Array.isArray(entry)) throw new Error('expo-splash-screen plugin is not configured');
  return entry[1] as SplashOptions;
}

/** Width and height from a PNG's IHDR chunk, which always follows the 8-byte signature. */
function pngSize(relativePath: string): { width: number; height: number } {
  const bytes = readFileSync(join(ROOT, relativePath));
  if (bytes.toString('ascii', 12, 16) !== 'IHDR') throw new Error(`${relativePath} is not a PNG`);
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

describe.each(VARIANTS)('the %s build splash', (_name, variant) => {
  const splash = splashOptions(resolveConfig(variant));
  const modes = [
    ['light', splash],
    ['dark', { ...splash, ...splash.dark }],
  ] as const;

  it.each(modes)('shows the %s mark 200pt wide, with no resize mode', (_mode, options) => {
    expect(options.imageWidth).toBe(200);
    expect(options.resizeMode).toBeUndefined();
  });

  it.each(modes)('uses a square %s splash image, cropped to the mark', (_mode, options) => {
    if (!options.image) throw new Error('no splash image configured');
    const { width, height } = pngSize(options.image);
    expect(width).toBe(height);
  });
});
