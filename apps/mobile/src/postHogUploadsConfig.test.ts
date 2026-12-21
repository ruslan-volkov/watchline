import { readFileSync } from 'node:fs';
import { join } from 'node:path';

type ExpoConfig = { plugins?: unknown[] };
const dynamic: (ctx: { config: ExpoConfig }) => ExpoConfig = require('../app.config');

function resolveConfig(env: { APP_VARIANT?: string; HOG_PERSONAL_API_KEY?: string }): ExpoConfig {
  const saved = { ...process.env };
  delete process.env.APP_VARIANT;
  delete process.env.HOG_PERSONAL_API_KEY;
  for (const [name, value] of Object.entries(env)) {
    if (value !== undefined) process.env[name] = value;
  }
  try {
    const { expo } = JSON.parse(readFileSync(join(__dirname, '..', 'app.json'), 'utf8'));
    return dynamic({ config: expo });
  } finally {
    process.env = saved;
  }
}

const postHogUploads = (config: ExpoConfig) =>
  config.plugins?.find(
    (plugin) => Array.isArray(plugin) && plugin[0] === 'posthog-react-native/expo',
  );

describe('the source map and native symbol uploads to PostHog', () => {
  it.each([
    ['a preview', 'preview'],
    ['a production', undefined],
  ])('run in %s build that has the hog key', (_, variant) => {
    const config = resolveConfig({ APP_VARIANT: variant, HOG_PERSONAL_API_KEY: 'phx_key' });

    expect(postHogUploads(config)).toEqual([
      'posthog-react-native/expo',
      expect.objectContaining({ uploadNativeSymbols: true }),
    ]);
  });

  it.each([
    ['a development or e2e', 'development'],
    ['a production', undefined],
  ])('stay out of %s build without the hog key, so it builds without hog', (_, variant) => {
    expect(postHogUploads(resolveConfig({ APP_VARIANT: variant }))).toBeUndefined();
  });

  it('keep the plugins the app already has', () => {
    const plain = resolveConfig({});
    const uploading = resolveConfig({ HOG_PERSONAL_API_KEY: 'phx_key' });

    expect(uploading.plugins?.slice(0, -1)).toEqual(plain.plugins);
  });
});
