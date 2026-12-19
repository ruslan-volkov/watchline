import { appEnvFrom, postHogConfig, withoutPersonalData } from './posthogConfig';

const event = (
  properties: Record<string, unknown>,
  extra: { $set?: Record<string, unknown>; $set_once?: Record<string, unknown> } = {},
) => ({ uuid: 'e1', event: 'search_performed', properties, ...extra });

describe('withoutPersonalData', () => {
  it('drops the search text from the page address', () => {
    const scrubbed = withoutPersonalData(
      event({
        $current_url: 'https://watchline.app/search?q=the%20bear',
        query_length: 8,
      }),
    );

    expect(scrubbed.properties).toEqual({
      $current_url: 'https://watchline.app/search',
      query_length: 8,
    });
  });

  it('drops the sign-in token from the confirmation link and its fragment', () => {
    const scrubbed = withoutPersonalData(
      event({
        $current_url: 'https://watchline.app/confirm?token_hash=abc&type=email#access_token=xyz',
      }),
    );

    expect(scrubbed.properties.$current_url).toBe('https://watchline.app/confirm');
  });

  it('scrubs the first address and referrer PostHog keeps on the person', () => {
    const scrubbed = withoutPersonalData(
      event(
        { $referrer: 'https://watchline.app/search?q=dune' },
        {
          $set: { $current_url: 'https://watchline.app/search?q=dune' },
          $set_once: { $initial_current_url: 'https://watchline.app/confirm?token_hash=abc' },
        },
      ),
    );

    expect(scrubbed.properties.$referrer).toBe('https://watchline.app/search');
    expect(scrubbed.$set).toEqual({ $current_url: 'https://watchline.app/search' });
    expect(scrubbed.$set_once).toEqual({ $initial_current_url: 'https://watchline.app/confirm' });
  });

  it('leaves ids, counts and the path alone', () => {
    const properties = {
      tmdb_id: 550,
      result_count: 3,
      $pathname: '/media/movie/550',
      $referrer: '$direct',
    };

    expect(withoutPersonalData(event(properties)).properties).toEqual(properties);
  });
});

describe('appEnvFrom', () => {
  it('takes the environment the Vercel project names', () => {
    expect(appEnvFrom('staging', false)).toBe('staging');
    expect(appEnvFrom('production', false)).toBe('production');
  });

  it('tags a dev server as development, whatever the variable says', () => {
    expect(appEnvFrom('production', true)).toBe('development');
    expect(appEnvFrom(undefined, true)).toBe('development');
  });

  it('counts a build with no or an unknown environment as production', () => {
    expect(appEnvFrom(undefined, false)).toBe('production');
    expect(appEnvFrom('prod', false)).toBe('production');
  });
});

describe('postHogConfig', () => {
  it('turns analytics off without a key, so a contributor runs the web app without one', () => {
    expect(postHogConfig({ DEV: true })).toBeNull();
    expect(postHogConfig({ DEV: false, VITE_POSTHOG_KEY: '' })).toBeNull();
  });

  it("sends to PostHog's EU cloud unless a host is set", () => {
    expect(postHogConfig({ DEV: false, VITE_POSTHOG_KEY: 'phc_1' })?.options.api_host).toBe(
      'https://eu.i.posthog.com',
    );
    expect(
      postHogConfig({
        DEV: false,
        VITE_POSTHOG_KEY: 'phc_1',
        VITE_POSTHOG_HOST: 'https://ph.example.com',
      })?.options.api_host,
    ).toBe('https://ph.example.com');
  });

  it('records only the events the app tracks: no clicks, page views or recordings', () => {
    const options = postHogConfig({ DEV: false, VITE_POSTHOG_KEY: 'phc_1' })?.options;

    expect(options).toMatchObject({
      autocapture: false,
      capture_pageview: false,
      capture_pageleave: false,
      disable_session_recording: true,
      disable_surveys: true,
      disable_external_dependency_loading: true,
      save_referrer: false,
      before_send: withoutPersonalData,
    });
  });

  it('tags every event with app_env', () => {
    expect(
      postHogConfig({ DEV: false, VITE_POSTHOG_KEY: 'phc_1', VITE_APP_ENV: 'staging' })?.appEnv,
    ).toBe('staging');
  });
});
