import { webFeedbackContext } from './webFeedbackContext';

const FIREFOX =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 14.5; rv:134.0) Gecko/20100101 Firefox/134.0';
const CHROME =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.6778.86 Safari/537.36';
const EDGE =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.2903.70';
const SAFARI =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1';
const CHROME_ON_IOS =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1';

const build = {
  release: '4ea48c4b1f0e2a7d9c3b5e6f7a8b9c0d1e2f3a4b',
  appEnv: 'production',
} as const;

describe('the context a Feedback is sent with from the web', () => {
  it('names the app, its release, the browser and its major version, and the environment', () => {
    expect(webFeedbackContext({ build, userAgent: FIREFOX, route: '/' })).toEqual({
      app: 'web',
      appVersion: '4ea48c4b1f0e',
      os: 'Firefox',
      osVersion: '134',
      screen: '/',
      appEnv: 'production',
    });
  });

  it.each([
    [CHROME, 'Chrome', '131'],
    [EDGE, 'Edge', '131'],
    [SAFARI, 'Safari', '18'],
    [CHROME_ON_IOS, 'Chrome', '131'],
    ['curl/8.7.1', 'unknown', 'unknown'],
  ])('tells the browser apart in %s', (userAgent, os, osVersion) => {
    expect(webFeedbackContext({ build, userAgent, route: '/' })).toMatchObject({ os, osVersion });
  });

  it('sends the route template of the page, never its real address', () => {
    const context = webFeedbackContext({
      build,
      userAgent: FIREFOX,
      route: '/media/$type/$tmdbId',
    });

    expect(context.screen).toBe('/media/:type/:tmdbId');
  });

  it('sends no screen when no route had resolved', () => {
    expect(webFeedbackContext({ build, userAgent: FIREFOX, route: null }).screen).toBeNull();
  });
});
