import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '..');
const EXPO_CLI = require.resolve('expo/bin/cli');

type Variant = { name: string };
const { VARIANTS }: { VARIANTS: Record<string, Variant> } = require('../app.config');

type InfoPlist = Record<string, unknown>;
type LocaleFile = { ios?: InfoPlist; android?: Record<string, unknown> } & Record<string, unknown>;
type ResolvedConfig = {
  name: string;
  locales?: Record<string, string>;
  ios: { infoPlist: InfoPlist };
};

function introspectedConfig(variant: string | undefined): ResolvedConfig {
  const env = { ...process.env };
  delete env.APP_VARIANT;
  if (variant) env.APP_VARIANT = variant;
  const out = execFileSync(
    process.execPath,
    [EXPO_CLI, 'config', '--type', 'introspect', '--json'],
    {
      cwd: ROOT,
      env,
      encoding: 'utf8',
    },
  );
  return JSON.parse(out);
}

const readLocale = (path: string): LocaleFile => JSON.parse(readFileSync(join(ROOT, path), 'utf8'));

const keysOf = (file: LocaleFile) =>
  Object.fromEntries(
    Object.entries(file).map(([key, value]) => [
      key,
      value && typeof value === 'object' ? Object.keys(value).sort() : null,
    ]),
  );

const PROMPTS = ['NSLocalNetworkUsageDescription', 'NSPhotoLibraryUsageDescription'];
const UNUSED_PROMPTS = [
  'NSCameraUsageDescription',
  'NSMicrophoneUsageDescription',
  'NSFaceIDUsageDescription',
];
const DISPLAY_NAMES = ['CFBundleDisplayName', 'CFBundleName', 'app_name'];

const BUILDS: [string, string | undefined, string][] = [
  ['production', undefined, 'Watchline'],
  ...Object.entries(VARIANTS).map(([key, { name }]): [string, string, string] => [key, key, name]),
];

describe.each(BUILDS)('the %s build’s native strings', (_build, variant, displayName) => {
  const config = introspectedConfig(variant);
  const infoPlist = config.ios.infoPlist;
  const locales = Object.fromEntries(
    Object.entries(config.locales ?? {}).map(([language, path]) => [language, readLocale(path)]),
  );

  it('lists a French and an English locale file', () => {
    expect(Object.keys(locales).sort()).toEqual(['en', 'fr']);
  });

  it('holds the photo and local network prompts, with the same keys in both files', () => {
    expect(keysOf(locales.fr)).toEqual({ ios: PROMPTS });
    expect(keysOf(locales.en)).toEqual(keysOf(locales.fr));
  });

  it('writes each prompt in its own Language', () => {
    expect(locales.fr.ios?.NSPhotoLibraryUsageDescription).toBe(
      'Watchline utilise tes photos pour choisir un avatar.',
    );
    expect(locales.en.ios?.NSPhotoLibraryUsageDescription).toBe(
      'Watchline uses your photos to choose an avatar.',
    );
    for (const key of PROMPTS) expect(locales.en.ios?.[key]).not.toBe(locales.fr.ios?.[key]);
  });

  it('falls back to the English prompts, as the development region is English', () => {
    for (const key of PROMPTS) expect(infoPlist[key]).toBe(locales.en.ios?.[key]);
  });

  it('keeps the display name out of the locale files, so the variant’s name shows', () => {
    for (const file of Object.values(locales)) {
      for (const scope of [file, file.ios ?? {}, file.android ?? {}]) {
        for (const key of DISPLAY_NAMES) expect(scope).not.toHaveProperty([key]);
      }
    }
    expect(config.name).toBe(displayName);
    expect(infoPlist.CFBundleDisplayName).toBe(displayName);
  });

  it('declares no camera, microphone or Face ID prompt', () => {
    for (const key of UNUSED_PROMPTS) {
      expect(infoPlist).not.toHaveProperty([key]);
      for (const file of Object.values(locales)) expect(file.ios ?? {}).not.toHaveProperty([key]);
    }
  });
});
