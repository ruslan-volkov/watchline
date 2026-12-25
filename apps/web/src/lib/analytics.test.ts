import { type ConsentStore, createAnalytics, loadingClient } from './analytics';
import { fakeClient, memoryConsent } from './analyticsFakes';

const unreadable: ConsentStore = {
  read: () => {
    throw new Error('localStorage is blocked');
  },
  write: () => {
    throw new Error('localStorage is blocked');
  },
};

describe('createAnalytics', () => {
  it('counts a User who never answered', () => {
    const { client, sent } = fakeClient();
    const analytics = createAnalytics({
      start: () => client,
      consent: memoryConsent(),
      appEnv: 'staging',
    });

    analytics.track('signed_up', { method: 'email' });

    expect(analytics.enabled()).toBe(true);
    expect(sent).toEqual([{ event: 'signed_up', props: { method: 'email' } }]);
  });

  it('counts a User whose stored answer cannot be read', () => {
    const { client, sent } = fakeClient();
    const analytics = createAnalytics({
      start: () => client,
      consent: unreadable,
      appEnv: 'staging',
    });

    analytics.track('signed_out');

    expect(analytics.enabled()).toBe(true);
    expect(sent).toEqual([{ event: 'signed_out', props: undefined }]);
  });

  it('records nothing, and never starts PostHog, for a User who opted out where errors go unreported', () => {
    const start = jest.fn(() => fakeClient().client);
    const analytics = createAnalytics({ start, consent: memoryConsent('off'), appEnv: 'staging' });

    analytics.track('signed_in', { method: 'email' });

    expect(analytics.enabled()).toBe(false);
    expect(start).not.toHaveBeenCalled();
  });

  it('stops recording the moment the User opts out, and remembers it', () => {
    const { client, sent } = fakeClient();
    const consent = memoryConsent();
    const analytics = createAnalytics({ start: () => client, consent, appEnv: 'staging' });
    analytics.track('signed_in', { method: 'email' });

    analytics.setEnabled(false);
    analytics.track('signed_out');

    expect(sent.map(({ event }) => event)).toEqual(['signed_in']);
    expect(consent.value).toBe('off');
    expect(analytics.enabled()).toBe(false);
  });

  it('records again once the User opts back in, starting with the event that follows', () => {
    const { client, sent } = fakeClient();
    const consent = memoryConsent('off');
    const analytics = createAnalytics({ start: () => client, consent, appEnv: 'staging' });

    analytics.setEnabled(true);
    analytics.track('setting_changed', { setting: 'analytics', value: 'on' });

    expect(sent).toEqual([
      { event: 'setting_changed', props: { setting: 'analytics', value: 'on' } },
    ]);
    expect(consent.value).toBe('on');
  });

  it('keeps the choice for this visit when the browser will not store it', () => {
    const { client, sent } = fakeClient();
    const analytics = createAnalytics({
      start: () => client,
      consent: unreadable,
      appEnv: 'staging',
    });

    analytics.setEnabled(false);
    analytics.track('signed_out');

    expect(analytics.enabled()).toBe(false);
    expect(sent).toEqual([]);
  });

  it('does nothing without a PostHog key', () => {
    const analytics = createAnalytics({
      start: () => null,
      consent: memoryConsent(),
      appEnv: 'staging',
    });

    expect(() => analytics.track('signed_out')).not.toThrow();
    expect(() => analytics.setEnabled(false)).not.toThrow();
  });

  it('tells a subscriber when the choice changes', () => {
    const analytics = createAnalytics({
      start: () => null,
      consent: memoryConsent(),
      appEnv: 'staging',
    });
    const listener = jest.fn();
    const unsubscribe = analytics.subscribe(listener);

    analytics.setEnabled(false);
    unsubscribe();
    analytics.setEnabled(true);

    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe('identifying the signed-in User', () => {
  const now = () => new Date('2026-12-19T10:00:00.000Z');
  const user = (id: string) => ({ user: { id, is_anonymous: false } });
  const guest = { user: { id: 'guest-1', is_anonymous: true } };

  function setup(consentValue: string | null = null) {
    const fake = fakeClient();
    const start = jest.fn(() => fake.client);
    const analytics = createAnalytics({
      start,
      consent: memoryConsent(consentValue),
      appEnv: 'staging',
      now,
    });
    return { ...fake, start, analytics };
  }

  it('identifies the User by their id only, never their Username, once per session', () => {
    const { analytics, calls } = setup();

    analytics.setSession(user('user-1'));
    analytics.setSession(user('user-1'));

    expect(calls).toEqual([
      ['identify', 'user-1', { $set_once: { first_seen_at: '2026-12-19T10:00:00.000Z' } }],
    ]);
  });
  it('forgets the User on sign-out, keeping app_env, so the next account starts as someone new', () => {
    const { analytics, calls } = setup();
    analytics.setSession(user('user-1'));
    calls.length = 0;

    analytics.setSession(null);
    analytics.setSession(user('user-2'));

    expect(calls).toEqual([
      ['reset'],
      ['register', { app_env: 'staging' }],
      ['identify', 'user-2', { $set_once: { first_seen_at: '2026-12-19T10:00:00.000Z' } }],
    ]);
  });

  it('forgets the User on sign-out after they turned analytics off, and still records nothing', () => {
    const { analytics, calls, sent } = setup();
    analytics.setSession(user('user-1'));
    analytics.setEnabled(false);
    calls.length = 0;

    analytics.setSession(null);
    analytics.track('signed_out');

    expect(calls).toEqual([['reset'], ['register', { app_env: 'staging' }]]);
    expect(sent).toEqual([]);
  });

  it('forgets whoever this browser last identified when the visit starts signed out', () => {
    const { analytics, calls } = setup();

    analytics.setSession(null);

    expect(calls).toEqual([['reset'], ['register', { app_env: 'staging' }]]);
  });

  it('forgets a User whose session ended in an earlier visit with analytics off, once it is turned back on', () => {
    const { analytics, calls, start } = setup('off');

    analytics.setSession(null);
    expect(start).not.toHaveBeenCalled();

    analytics.setEnabled(true);

    expect(calls).toEqual([['reset'], ['register', { app_env: 'staging' }]]);
  });
  it('neither starts PostHog nor sends anything for a User who opted out where errors go unreported', () => {
    const { analytics, start } = setup('off');

    analytics.setSession(user('user-1'));
    analytics.setSession(null);

    expect(start).not.toHaveBeenCalled();
  });

  it('identifies the signed-in User once they turn analytics back on', () => {
    const { analytics, calls } = setup('off');
    analytics.setSession(user('user-1'));

    analytics.setEnabled(true);

    expect(calls).toEqual([
      ['identify', 'user-1', { $set_once: { first_seen_at: '2026-12-19T10:00:00.000Z' } }],
    ]);
  });

  it('forgets a User who signed out while analytics was off, once it is turned back on', () => {
    const { analytics, calls } = setup('off');
    analytics.setSession(user('user-1'));
    analytics.setSession(null);

    analytics.setEnabled(true);

    expect(calls).toEqual([['reset'], ['register', { app_env: 'staging' }]]);
  });

  it('keeps a Guest anonymous, and identifies them once they sign up and confirm', () => {
    const { analytics, calls } = setup();

    analytics.setSession(guest);
    expect(calls).toEqual([]);

    analytics.setSession({ user: { id: 'guest-1', is_anonymous: false } });
    expect(calls).toEqual([
      ['identify', 'guest-1', { $set_once: { first_seen_at: '2026-12-19T10:00:00.000Z' } }],
    ]);
  });
});

describe('dropping queued usage when the account is deleted', () => {
  it('drops the queue before the User is forgotten on sign-out', () => {
    const { client, calls } = fakeClient();
    const analytics = createAnalytics({
      start: () => client,
      consent: memoryConsent(),
      appEnv: 'staging',
    });
    analytics.setSession({ user: { id: 'user-1', is_anonymous: false } });
    calls.length = 0;

    analytics.dropQueuedUsage();
    analytics.setSession(null);

    expect(calls).toEqual([['dropQueue'], ['reset'], ['register', { app_env: 'staging' }]]);
  });

  it('does not start PostHog for a User who opted out', () => {
    const start = jest.fn(() => fakeClient().client);
    const analytics = createAnalytics({ start, consent: memoryConsent('off'), appEnv: 'staging' });

    analytics.dropQueuedUsage();

    expect(start).not.toHaveBeenCalled();
  });
});

describe('Error Reports', () => {
  const user = (id: string) => ({ user: { id, is_anonymous: false } });
  const guest = { user: { id: 'guest-1', is_anonymous: true } };

  function setup(consentValue: string | null = null) {
    const fake = fakeClient();
    const start = jest.fn(() => fake.client);
    const analytics = createAnalytics({
      start,
      consent: memoryConsent(consentValue),
      appEnv: 'production',
      reportsErrors: true,
    });
    return { ...fake, start, analytics };
  }

  it('starts PostHog at once, so an error thrown before any event is still reported', () => {
    const { start } = setup();

    expect(start).toHaveBeenCalledTimes(1);
  });

  it('starts PostHog for a User who turned analytics off, but still records nothing', () => {
    const { analytics, start, sent, calls } = setup('off');

    analytics.setSession(user('user-1'));
    analytics.track('signed_in', { method: 'email' });

    expect(start).toHaveBeenCalledTimes(1);
    expect(sent).toEqual([]);
    expect(calls).toEqual([]);
  });

  it('reports a render error whether analytics is on or off', () => {
    const { analytics, reported } = setup('off');
    const error = new Error('render failed');

    analytics.reportError(error);

    expect(reported).toEqual([error]);
  });

  it('reports an Auth failure as a handled Error Report fingerprinted by its Auth code', () => {
    const { analytics, reported, reportedWith } = setup('off');
    const error = new Error('unexpected_failure (status 500)');

    analytics.reportAuthFailure({ error, fingerprint: 'auth:unexpected_failure' });

    expect(reported).toEqual([error]);
    expect(reportedWith).toEqual([{ $exception_fingerprint: 'auth:unexpected_failure' }]);
  });

  it('reports no Auth failure where it does not report errors', () => {
    const { client, reported } = fakeClient();
    const analytics = createAnalytics({
      start: () => client,
      consent: memoryConsent(),
      appEnv: 'development',
    });

    analytics.reportAuthFailure({ error: new Error('no_code'), fingerprint: 'auth:no_code' });

    expect(reported).toEqual([]);
  });

  it('reports nothing where it does not report errors, as on a dev server', () => {
    const { client, reported } = fakeClient();
    const analytics = createAnalytics({
      start: () => client,
      consent: memoryConsent(),
      appEnv: 'development',
    });

    analytics.reportError(new Error('render failed'));

    expect(reported).toEqual([]);
  });

  it('names nobody before a session', () => {
    expect(setup().analytics.errorIdentity()).toEqual({ kind: 'signed_out' });
  });

  it('names the signed-in User, and whether they share usage, as it changes', () => {
    const { analytics } = setup();
    analytics.setSession(user('user-1'));

    expect(analytics.errorIdentity()).toEqual({
      kind: 'user',
      userId: 'user-1',
      sharesUsage: true,
    });

    analytics.setEnabled(false);

    expect(analytics.errorIdentity()).toEqual({
      kind: 'user',
      userId: 'user-1',
      sharesUsage: false,
    });
  });

  it('names a Guest as a Guest', () => {
    const { analytics } = setup('off');
    analytics.setSession(guest);

    expect(analytics.errorIdentity()).toEqual({
      kind: 'guest',
      guestId: 'guest-1',
      sharesUsage: false,
    });
  });

  it('names nobody once the session ends', () => {
    const { analytics } = setup();
    analytics.setSession(user('user-1'));

    analytics.setSession(null);

    expect(analytics.errorIdentity()).toEqual({ kind: 'signed_out' });
  });
});

describe('loadingClient', () => {
  const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

  it('sends what was recorded while PostHog loaded, in order, once it arrives', async () => {
    const { client, sent } = fakeClient();
    const loading = loadingClient(() => Promise.resolve(client));

    loading.capture('signed_in', { method: 'email' });
    loading.capture('signed_out');
    await flush();
    loading.capture('signed_up', { method: 'email' });

    expect(sent.map(({ event }) => event)).toEqual(['signed_in', 'signed_out', 'signed_up']);
  });

  it('reports an error caught while PostHog loaded, once it arrives', async () => {
    const { client, reported } = fakeClient();
    const loading = loadingClient(() => Promise.resolve(client));
    const error = new Error('render failed');

    loading.captureException(error);
    await flush();

    expect(reported).toEqual([error]);
  });

  it('drops what was recorded when PostHog fails to load', async () => {
    const loading = loadingClient(() => Promise.reject(new Error('blocked by an ad blocker')));

    loading.capture('signed_out');
    await flush();

    expect(() => loading.capture('signed_out')).not.toThrow();
  });

  it('warns in the console when PostHog fails to load, so the failure is not silent', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const error = new Error('blocked by an ad blocker');

    loadingClient(() => Promise.reject(error));
    await flush();

    expect(warn).toHaveBeenCalledWith('[analytics failed to load]', error);
    warn.mockRestore();
  });
});
