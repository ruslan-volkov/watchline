import { readFileSync } from 'node:fs';
import { join } from 'node:path';

type ExpoConfig = {
  extra?: Record<string, unknown>;
  slug?: string;
  scheme?: string;
  ios?: { bundleIdentifier?: string; entitlements?: Record<string, unknown> };
  android?: { package?: string };
};
const dynamic: (ctx: { config: ExpoConfig }) => ExpoConfig = require('../app.config');

function resolveConfig(variant: string | undefined): ExpoConfig {
  const saved = process.env.APP_VARIANT;
  if (variant === undefined) delete process.env.APP_VARIANT;
  else process.env.APP_VARIANT = variant;
  try {
    const { expo } = JSON.parse(readFileSync(join(__dirname, '..', 'app.json'), 'utf8'));
    return dynamic({ config: expo });
  } finally {
    if (saved === undefined) delete process.env.APP_VARIANT;
    else process.env.APP_VARIANT = saved;
  }
}

describe('the build variant the app reads at runtime', () => {
  it.each(['development', 'preview'])('carries APP_VARIANT=%s from the build', (variant) => {
    expect(resolveConfig(variant).extra?.appVariant).toBe(variant);
  });

  it('is absent from a production build, which sets no variant', () => {
    expect(resolveConfig(undefined).extra).not.toHaveProperty('appVariant');
  });

  it('keeps the EAS project id', () => {
    expect(resolveConfig('preview').extra?.eas).toEqual({
      projectId: 'bbb2ec66-fe91-416a-81c2-44410ca67b18',
    });
  });
});

describe('the identifiers an installed app is tied to', () => {
  it.each([
    [undefined, 'com.rvolkov.watchline', 'watchline'],
    ['development', 'com.rvolkov.watchline.dev', 'watchlinedev'],
    ['preview', 'com.rvolkov.watchline.staging', 'watchlinestaging'],
  ])('keep the old name when APP_VARIANT is %s', (variant, id, scheme) => {
    const config = resolveConfig(variant);
    expect(config.ios?.bundleIdentifier).toBe(id);
    expect(config.android?.package).toBe(id);
    expect(config.scheme).toBe(scheme);
    expect(config.slug).toBe('Watchline');
  });
});

describe('the Declared Age Range entitlement', () => {
  it.each(['development', 'preview', undefined])('is in the %s build', (variant) => {
    expect(resolveConfig(variant).ios?.entitlements).toMatchObject({
      'com.apple.developer.declared-age-range': true,
    });
  });
});
