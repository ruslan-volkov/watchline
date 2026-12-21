import type { ErrorReportIdentity } from '@watchline/client';

import {
  appEnvFrom,
  beforeSend,
  type ErrorReportSource,
  postHogConfig,
  withoutPersonalData,
} from './posthogConfig';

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
  it('takes the environment the deploy names', () => {
    expect(appEnvFrom('staging', false)).toBe('staging');
    expect(appEnvFrom('production', false)).toBe('production');
  });

  it('tags a dev server as development, whatever the variable says', () => {
    expect(appEnvFrom('production', true)).toBe('development');
    expect(appEnvFrom(undefined, true)).toBe('development');
  });

  it('names no environment for a build with no or an unknown one', () => {
    expect(appEnvFrom(undefined, false)).toBeNull();
    expect(appEnvFrom('prod', false)).toBeNull();
  });
});

describe('postHogConfig', () => {
  it('turns analytics off without a key, so a contributor runs the web app without one', () => {
    expect(postHogConfig({ DEV: true })).toBeNull();
    expect(postHogConfig({ DEV: false, VITE_POSTHOG_KEY: '' })).toBeNull();
  });

  it('turns analytics off for a build that names no environment, so it is never counted as production', () => {
    expect(postHogConfig({ DEV: false, VITE_POSTHOG_KEY: 'phc_1' })).toBeNull();
    expect(
      postHogConfig({ DEV: false, VITE_POSTHOG_KEY: 'phc_1', VITE_APP_ENV: 'prod' }),
    ).toBeNull();
  });

  it("sends to PostHog's EU cloud, the one host both Content-Security-Policies allow", () => {
    expect(
      postHogConfig({ DEV: false, VITE_POSTHOG_KEY: 'phc_1', VITE_APP_ENV: 'production' })?.options
        .api_host,
    ).toBe('https://eu.i.posthog.com');
  });

  it('records only the events the app tracks: no clicks, page views or recordings', () => {
    const options = postHogConfig({
      DEV: false,
      VITE_POSTHOG_KEY: 'phc_1',
      VITE_APP_ENV: 'production',
    })?.options;

    expect(options).toMatchObject({
      autocapture: false,
      capture_pageview: false,
      capture_pageleave: false,
      disable_session_recording: true,
      disable_surveys: true,
      disable_external_dependency_loading: true,
      save_referrer: false,
    });
  });

  it('reports uncaught errors and unhandled rejections outside development, never the console', () => {
    for (const VITE_APP_ENV of ['staging', 'production']) {
      expect(
        postHogConfig({ DEV: false, VITE_POSTHOG_KEY: 'phc_1', VITE_APP_ENV })?.options
          .capture_exceptions,
      ).toEqual({
        capture_unhandled_errors: true,
        capture_unhandled_rejections: true,
        capture_console_errors: false,
      });
    }
  });

  it('reports no errors from a dev server', () => {
    expect(
      postHogConfig({ DEV: true, VITE_POSTHOG_KEY: 'phc_1' })?.options.capture_exceptions,
    ).toBe(false);
  });

  it('tags every event with app_env', () => {
    expect(
      postHogConfig({ DEV: false, VITE_POSTHOG_KEY: 'phc_1', VITE_APP_ENV: 'staging' })?.appEnv,
    ).toBe('staging');
  });
});

describe('beforeSend', () => {
  const USER_ID = '3f1a7c9e-2b4d-4a6f-8c1e-9d0b7a5f3c21';
  const GUEST_ID = '7c2e9b14-5d3a-4f8e-9a61-2b0c4d8e6f17';
  const ANONYMOUS_ID = 'a9b8c7d6-0000-4000-8000-000000000001';

  function source(
    identity: ErrorReportIdentity,
    overrides: Partial<ErrorReportSource> = {},
  ): ErrorReportSource {
    const analyticsOn = identity.kind === 'signed_out' || identity.sharesUsage;
    return {
      analyticsOn: () => analyticsOn,
      errorReportContext: () => ({
        release: 'abc123',
        appEnv: 'production',
        route: '/media/$type/$tmdbId',
        identity,
        anonymousId: ANONYMOUS_ID,
      }),
      ...overrides,
    };
  }

  const exceptionEvent = () => ({
    uuid: 'e1',
    event: '$exception',
    properties: {
      token: 'phc_1',
      distinct_id: USER_ID,
      $device_id: 'device-1',
      $session_id: 'session-1',
      $current_url: 'https://watchline.app/search?q=the%20bear',
      $pathname: '/media/movie/550',
      $browser: 'Firefox',
      $lib: 'web',
      $lib_version: '1.467.2',
      $exception_level: 'error',
      $exception_list: [
        {
          type: 'TypeError',
          value: 'No account for jane@example.com',
          mechanism: { handled: false, synthetic: false, type: 'onerror' },
          stacktrace: {
            type: 'raw',
            frames: [
              {
                platform: 'web:javascript',
                filename: 'https://watchline.app/assets/index-abc.js?v=1',
                function: 'loadMedia',
                lineno: 1,
                colno: 3456,
                in_app: true,
                chunk_id: 'chunk-1',
              },
            ],
          },
        },
      ],
    },
    $set: { $current_url: 'https://watchline.app/search?q=the%20bear' },
    $set_once: { $initial_current_url: 'https://watchline.app/confirm?token_hash=abc' },
  });

  it('sends only the allowlist on an Error Report, with the message masked', () => {
    const sent = beforeSend(source({ kind: 'user', userId: USER_ID, sharesUsage: true }))(
      exceptionEvent(),
    );

    expect(sent).toEqual({
      uuid: 'e1',
      event: '$exception',
      properties: {
        token: 'phc_1',
        distinct_id: USER_ID,
        $lib: 'web',
        $lib_version: '1.467.2',
        $exception_level: 'error',
        $exception_list: [
          {
            type: 'TypeError',
            value: 'No account for <email>',
            mechanism: { handled: false, synthetic: false, type: 'onerror' },
            stacktrace: {
              type: 'raw',
              frames: [
                {
                  platform: 'web:javascript',
                  filename: 'https://watchline.app/assets/index-abc.js',
                  function: 'loadMedia',
                  lineno: 1,
                  colno: 3456,
                  in_app: true,
                  chunk_id: 'chunk-1',
                },
              ],
            },
          },
        ],
        release: 'abc123',
        app_env: 'production',
        route: '/media/$type/$tmdbId',
        breadcrumbs: [],
        console: [],
      },
    });
  });

  it('sends the Error Report of a User who turned analytics off, without their id', () => {
    const sent = beforeSend(source({ kind: 'user', userId: USER_ID, sharesUsage: false }))(
      exceptionEvent(),
    );

    expect(sent?.properties).toMatchObject({
      distinct_id: ANONYMOUS_ID,
      $process_person_profile: false,
    });
    expect(JSON.stringify(sent)).not.toContain(USER_ID);
  });

  it("names a Guest who shares usage by their id, and marks the report as a Guest's", () => {
    const sent = beforeSend(source({ kind: 'guest', guestId: GUEST_ID, sharesUsage: true }))(
      exceptionEvent(),
    );

    expect(sent?.properties).toMatchObject({ distinct_id: GUEST_ID, is_guest: true });
    expect(sent?.properties).not.toHaveProperty('$process_person_profile');
  });

  it('keeps a Guest who turned analytics off anonymous, still marked as a Guest', () => {
    const sent = beforeSend(source({ kind: 'guest', guestId: GUEST_ID, sharesUsage: false }))(
      exceptionEvent(),
    );

    expect(sent?.properties).toMatchObject({
      distinct_id: ANONYMOUS_ID,
      $process_person_profile: false,
      is_guest: true,
    });
    expect(JSON.stringify(sent)).not.toContain(GUEST_ID);
  });

  it('sends no Error Report when there is no report context, as on a dev server', () => {
    const send = beforeSend(source({ kind: 'signed_out' }, { errorReportContext: () => null }));

    expect(send(exceptionEvent())).toBeNull();
  });

  it('drops every analytics event while analytics is off', () => {
    const send = beforeSend(source({ kind: 'user', userId: USER_ID, sharesUsage: false }));

    expect(send(event({ query_length: 8 }))).toBeNull();
  });

  it('scrubs analytics events while analytics is on, as before', () => {
    const send = beforeSend(source({ kind: 'user', userId: USER_ID, sharesUsage: true }));

    expect(
      send(event({ $current_url: 'https://watchline.app/search?q=dune', query_length: 4 }))
        ?.properties,
    ).toEqual({ $current_url: 'https://watchline.app/search', query_length: 4 });
  });

  it('passes on an event PostHog already dropped', () => {
    expect(beforeSend(source({ kind: 'signed_out' }))(null)).toBeNull();
  });
});
