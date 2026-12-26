import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { act } from 'react';
import * as ReactNative from 'react-native';
import { createRoot } from 'test-renderer';

import { SplashGround } from '@/components/SplashGround';

const ROOT = join(__dirname, '..');

type SplashMode = {
  image?: string;
  imageWidth?: number;
  resizeMode?: string;
  backgroundColor?: string;
};
type PlatformSplash = SplashMode & { dark?: SplashMode };
type SplashOptions = PlatformSplash & { ios?: PlatformSplash; android?: PlatformSplash };
type ExpoConfig = { plugins?: (string | [string, unknown])[] };
type DynamicConfig = ((ctx: { config: ExpoConfig }) => ExpoConfig) & {
  VARIANTS: Record<string, unknown>;
};

type Mode = 'light' | 'dark';

const dynamic: DynamicConfig = require('../app.config');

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

function pngSize(relativePath: string): { width: number; height: number } {
  const bytes = readFileSync(join(ROOT, relativePath));
  if (bytes.toString('ascii', 12, 16) !== 'IHDR') throw new Error(`${relativePath} is not a PNG`);
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

function effectiveSplash(
  splash: SplashOptions,
  platform: 'ios' | 'android',
  mode: Mode,
): SplashMode {
  const { ios: _ios, android: _android, dark, ...base } = splash;
  const { dark: platformDark, ...platformBase } = splash[platform] ?? {};
  const light = { ...base, ...platformBase };
  return mode === 'light' ? light : { ...light, ...dark, ...platformDark };
}

function groundPaintedByTheApp(mode: Mode): unknown {
  jest.spyOn(ReactNative, 'useColorScheme').mockReturnValue(mode);
  const root = createRoot();
  act(() => root.render(<SplashGround />));
  const [view] = root.container.queryAll((node) => node.type === 'View');
  const { backgroundColor } = ReactNative.StyleSheet.flatten(view?.props.style);
  act(() => root.unmount());
  return backgroundColor;
}

const EXPECTED = [
  ['ios', 'light', './assets/splash-ios-light.png', 240, '#FBFAF8'],
  ['ios', 'dark', './assets/splash-ios-dark.png', 240, '#2B1433'],
  ['android', 'light', './assets/splash-android-light.png', 288, '#FBFAF8'],
  ['android', 'dark', './assets/splash-android-dark.png', 288, '#2B1433'],
] as const;

afterEach(() => jest.restoreAllMocks());

describe.each(VARIANTS)('the %s build splash', (_name, variant) => {
  const splash = splashOptions(resolveConfig(variant));

  it.each(EXPECTED)(
    'shows on %s in %s mode %s, %ipt wide on %s, with no resize mode',
    (platform, mode, image, imageWidth, backgroundColor) => {
      const options = effectiveSplash(splash, platform, mode);
      expect(options).toMatchObject({ image, imageWidth, backgroundColor });
      expect(options.resizeMode).toBeUndefined();
    },
  );

  it.each(EXPECTED)('uses a square image on %s in %s mode', (platform, mode) => {
    const { image } = effectiveSplash(splash, platform, mode);
    if (!image) throw new Error('no splash image configured');
    const { width, height } = pngSize(image);
    expect(width).toBe(height);
  });

  it.each(EXPECTED)(
    'has on %s in %s mode the ground the app paints behind it',
    (platform, mode) => {
      expect(groundPaintedByTheApp(mode)).toBe(
        effectiveSplash(splash, platform, mode).backgroundColor,
      );
    },
  );
});
