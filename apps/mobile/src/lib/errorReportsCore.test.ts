import { type ConsentStore, createAnalytics } from './analyticsCore';
import { fakeClient, memoryConsent } from './analyticsFakes';
import { fakeErrorClient } from './errorReportFakes';
import { createErrorReports } from './errorReportsCore';

async function setup({
  consent = memoryConsent('on'),
  appEnv = 'production',
  storedId,
}: {
  consent?: ConsentStore;
  appEnv?: 'development' | 'staging' | 'production';
  storedId?: string;
} = {}) {
  const analyticsClient = fakeClient();
  const errors = fakeErrorClient({ storedId });
  const errorReports = createErrorReports({ start: errors.start, appEnv, release: '1.4.0' });
  const analytics = createAnalytics({
    start: () => analyticsClient.client,
    consent,
    appEnv,
    errorReports,
  });
  await analytics.init();
  return { analytics, errorReports, errors, events: analyticsClient.sent };
}

describe('JavaScript Error Reports', () => {
  it('sends an opted-out User’s Error Report with no user id, while their analytics stays off', async () => {
    const { analytics, errors, events } = await setup({ consent: memoryConsent('off') });
    analytics.identify('user-1');

    analytics.track('signed_in', { method: 'email' });
    errors.crash(new TypeError('undefined is not a function'));

    expect(events).toEqual([]);
    expect(errors.sent).toHaveLength(1);
    expect(errors.sent[0]?.distinct_id).toBe('anonymous-2');
    expect(errors.sent[0]?.properties).toMatchObject({
      distinct_id: 'anonymous-2',
      $process_person_profile: false,
    });
    expect(JSON.stringify(errors.sent)).not.toContain('user-1');
  });
});

describe('Error Report identity', () => {
  it('names a User who shares usage statistics by their user id only', async () => {
    const { analytics, errors } = await setup();
    analytics.identify('user-1');

    errors.crash(new TypeError('undefined is not a function'));

    expect(errors.sent[0]?.distinct_id).toBe('user-1');
    expect(errors.sent[0]?.properties.distinct_id).toBe('user-1');
    expect(errors.sent[0]?.properties).not.toHaveProperty('$process_person_profile');
    expect(JSON.stringify(errors.sent)).not.toContain('ada');
  });

  it('turns anonymous the moment the User opts out, and named again when they opt back in', async () => {
    const { analytics, errors } = await setup();
    analytics.identify('user-1');

    await analytics.setEnabled(false);
    errors.crash(new Error('after opting out'));
    await analytics.setEnabled(true);
    errors.crash(new Error('after opting back in'));

    expect(errors.sent.map(({ distinct_id }) => distinct_id)).toEqual(['anonymous-3', 'user-1']);
  });

  it('forgets a User the client remembered from an earlier launch once they stop sharing', async () => {
    const { analytics, errors } = await setup({
      consent: memoryConsent('off'),
      storedId: 'user-1',
    });
    analytics.identify('user-1');

    errors.crash(new Error('after relaunch'));

    expect(errors.sent).toHaveLength(1);
    expect(JSON.stringify(errors.sent)).not.toContain('user-1');
  });

  it('forgets a User the client remembered from an earlier launch once they are signed out', async () => {
    const { analytics, errors } = await setup({ storedId: 'user-1' });
    analytics.resetIdentity();

    errors.crash(new Error('after relaunch'));

    expect(errors.sent).toHaveLength(1);
    expect(JSON.stringify(errors.sent)).not.toContain('user-1');
  });

  it('forgets the User on sign-out', async () => {
    const { analytics, errors } = await setup();
    analytics.identify('user-1');

    analytics.resetIdentity();
    errors.crash(new Error('signed out'));

    expect(errors.sent[0]?.distinct_id).toBe('anonymous-3');
    expect(JSON.stringify(errors.sent)).not.toContain('user-1');
  });

  it('reports anonymously before the stored answer has been read', () => {
    const errors = fakeErrorClient();
    createErrorReports({ start: errors.start, appEnv: 'production', release: '1.4.0' });

    errors.crash(new Error('at launch'));

    expect(errors.sent[0]?.distinct_id).toBe('anonymous-1');
    expect(errors.sent[0]?.properties.$process_person_profile).toBe(false);
  });
});

describe('when Error Reports are sent', () => {
  it('sends none from a development build', async () => {
    const { analytics, errors } = await setup({ appEnv: 'development' });
    analytics.identify('user-1');

    errors.crash(new Error('in development'));

    expect(errors.start).not.toHaveBeenCalled();
    expect(errors.sent).toEqual([]);
  });

  it('works without a PostHog key, with no client at all', async () => {
    const errorReports = createErrorReports({
      start: () => null,
      appEnv: 'production',
      release: '1.4.0',
    });
    const analytics = createAnalytics({
      start: () => null,
      consent: memoryConsent('on'),
      appEnv: 'production',
      errorReports,
    });
    await analytics.init();

    expect(errorReports.client).toBeNull();
    expect(() => {
      analytics.trackScreen('/');
      analytics.track('signed_out');
      analytics.identify('user-1');
      analytics.resetIdentity();
    }).not.toThrow();
    await expect(analytics.setEnabled(false)).resolves.toBeUndefined();
  });

  it('sends nothing but exceptions through the Error Report client', async () => {
    const { analytics, errors } = await setup();
    analytics.identify('user-1');

    errors.emit('$identify', { $set_once: { first_seen_at: '2026-12-19T10:00:00.000Z' } });
    errors.emit('Application Opened', { from_background: false });
    errors.emit('$screen', { $screen_name: '/profile' });

    expect(errors.sent).toEqual([]);
  });
});

describe('what an Error Report carries', () => {
  it('carries app_env, release, the route template and breadcrumbs, and nothing outside the allowlist', async () => {
    const { analytics, errors } = await setup({ appEnv: 'staging' });
    analytics.identify('user-1');
    analytics.trackScreen('/media/[id]', { path: '/media/603', id: '603' });
    analytics.track('media_opened', { media_type: 'movie', tmdb_id: 603, source: 'search' });

    errors.crash(new TypeError('Cannot read "ada@example.com"'));

    expect(errors.sent).toEqual([
      {
        distinct_id: 'user-1',
        event: '$exception',
        properties: {
          distinct_id: 'user-1',
          $lib: 'posthog-react-native',
          $lib_version: '4.90.1',
          $exception_level: 'fatal',
          $exception_list: [
            {
              type: 'TypeError',
              value: 'Cannot read "<redacted>"',
              mechanism: { type: 'onerror', handled: false, synthetic: false },
              stacktrace: {
                type: 'raw',
                frames: [
                  {
                    platform: 'hermes',
                    filename: 'index.android.bundle',
                    function: 'MediaScreen',
                    lineno: 12,
                    colno: 4,
                    in_app: true,
                  },
                ],
              },
            },
          ],
          release: '1.4.0',
          app_env: 'staging',
          route: '/media/[id]',
          breadcrumbs: [
            { kind: 'navigation', route: '/media/[id]' },
            { kind: 'track', event: 'media_opened' },
          ],
          console: [],
        },
      },
    ]);
  });

  it('sends an Auth failure as one handled Error Report fingerprinted by its Auth code', async () => {
    const { analytics, errorReports, errors } = await setup();
    analytics.trackScreen('/(auth)/sign-in');
    const error = new Error('unexpected_failure (status 500)');
    error.name = 'AuthFailure';

    errorReports.reportAuthFailure({ error, fingerprint: 'auth:unexpected_failure' });

    expect(errors.sent).toHaveLength(1);
    expect(errors.sent[0]?.properties).toMatchObject({
      $exception_fingerprint: 'auth:unexpected_failure',
      $exception_list: [
        {
          type: 'AuthFailure',
          value: 'unexpected_failure (status 500)',
          mechanism: { handled: true },
        },
      ],
      route: '/(auth)/sign-in',
    });
  });

  it('sends an Age Check failure as one handled Error Report fingerprinted by its step and code', async () => {
    const { errorReports, errors } = await setup();

    errorReports.reportAgeCheckFailure({
      step: 'eligibility',
      code: 'ERR_AGE_RANGE_NOT_AVAILABLE',
    });

    expect(errors.sent).toHaveLength(1);
    expect(errors.sent[0]?.properties).toMatchObject({
      $exception_fingerprint: 'age-check:eligibility:ERR_AGE_RANGE_NOT_AVAILABLE',
      $exception_list: [
        {
          type: 'AgeCheckFailure',
          value: 'eligibility: ERR_AGE_RANGE_NOT_AVAILABLE',
          mechanism: { handled: true },
        },
      ],
    });
  });

  it('sends no Auth failure from a development build', async () => {
    const { errorReports, errors } = await setup({ appEnv: 'development' });

    errorReports.reportAuthFailure({ error: new Error('no_code'), fingerprint: 'auth:no_code' });

    expect(errors.sent).toEqual([]);
  });

  it('keeps only the last 20 breadcrumbs', async () => {
    const { analytics, errors } = await setup();
    for (let screen = 0; screen < 25; screen += 1) analytics.trackScreen(`/screen-${screen}`);

    errors.crash(new Error('after a long session'));

    const breadcrumbs = errors.sent[0]?.properties.breadcrumbs as { route: string }[];
    expect(breadcrumbs).toHaveLength(20);
    expect(breadcrumbs[0]?.route).toBe('/screen-5');
    expect(breadcrumbs[19]?.route).toBe('/screen-24');
  });
});
