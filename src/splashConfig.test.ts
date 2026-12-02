// The launch splash, as the build actually sees it: the dynamic config (app.config.js)
// applied to the static config (app.json), for every build variant.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '..');

type SplashMode = { image?: string; imageWidth?: number; resizeMode?: string };
type PlatformSplash = SplashMode & { dark?: SplashMode };
type SplashOptions = PlatformSplash & { ios?: PlatformSplash; android?: PlatformSplash };
type ExpoConfig = { plugins?: (string | [string, unknown])[] };
type DynamicConfig = ((ctx: { config: ExpoConfig }) => ExpoConfig) & {
  VARIANTS: Record<string, unknown>;
};

const dynamic: DynamicConfig = require('../app.config');

// Production is the build without a variant; every other build is a variant key.
const VARIANTS: [string, string | undefined][] = [
  ['production', undefined],
  ...Object.keys(dynamic.VARIANTS).map((key): [string, string] => [key, key]),
];

function resolveConfig(variant: string | undefined): ExpoConfig {
  const saved = process.env.APP_VARIANT;
  if (variant === undefined) delete process.env.APP_VARIANT;
  else process.env.APP_VARIANT = variant;
  try {
    const { expo } = JSON.parse(readFileSync(join(ROOT, 'app.json'), 'utf8'));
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

/** The options the plugin applies on one platform in one colour mode: the top level,
 *  overridden by the platform's block, each with its dark block layered on for dark mode. */
function effectiveSplash(
  splash: SplashOptions,
  platform: 'ios' | 'android',
  mode: 'light' | 'dark',
): SplashMode {
  const { ios: _ios, android: _android, dark, ...base } = splash;
  const { dark: platformDark, ...platformBase } = splash[platform] ?? {};
  const light = { ...base, ...platformBase };
  return mode === 'light' ? light : { ...light, ...dark, ...platformDark };
}

describe.each(VARIANTS)('the %s build splash', (_name, variant) => {
  const splash = splashOptions(resolveConfig(variant));
  const cases = (['ios', 'android'] as const).flatMap((platform) =>
    (['light', 'dark'] as const).map(
      (mode) => [platform, mode, effectiveSplash(splash, platform, mode)] as const,
    ),
  );

  it.each(cases)('shows the %s %s mark 200pt wide, with no resize mode', (_p, _m, options) => {
    expect(options.imageWidth).toBe(200);
    expect(options.resizeMode).toBeUndefined();
  });

  it.each(cases)('uses a square %s %s splash image', (_p, _m, options) => {
    if (!options.image) throw new Error('no splash image configured');
    const { width, height } = pngSize(options.image);
    expect(width).toBe(height);
  });
});
