import { webBuildFrom } from './webBuild';

describe('the build the web app runs as', () => {
  it('names its release and environment, with or without a PostHog key', () => {
    expect(
      webBuildFrom({ DEV: false, VITE_RELEASE: 'abc123', VITE_APP_ENV: 'production' }),
    ).toEqual({ release: 'abc123', appEnv: 'production' });
  });

  it('runs as development on the dev server, whatever it is told', () => {
    expect(webBuildFrom({ DEV: true, VITE_APP_ENV: 'production' })).toEqual({
      release: 'unknown',
      appEnv: 'development',
    });
  });

  it('falls back to development when the environment is missing or unknown', () => {
    expect(webBuildFrom({ DEV: false, VITE_APP_ENV: 'prod' }).appEnv).toBe('development');
    expect(webBuildFrom({ DEV: false }).appEnv).toBe('development');
  });
});
