import {
  type AnalyticsClient,
  type ConsentStore,
  appEnvFromVariant,
  createAnalytics,
} from './analyticsCore';

describe('appEnvFromVariant', () => {
  it.each([
    ['development', 'development'],
    ['preview', 'staging'],
    [undefined, 'production'],
  ])('a release build with APP_VARIANT=%s reports app_env=%s', (variant, appEnv) => {
    expect(appEnvFromVariant(variant, false)).toBe(appEnv);
  });

  it('reports development for a Metro run, whatever the variant', () => {
    expect(appEnvFromVariant(undefined, true)).toBe('development');
    expect(appEnvFromVariant('preview', true)).toBe('development');
  });
});

function fakeClient() {
  const sent: { event: string; props?: Record<string, unknown> }[] = [];
  const calls: unknown[][] = [];
  let superProperties: Record<string, unknown> = {};
  const client: AnalyticsClient & { optedOut: boolean } = {
    optedOut: false,
    capture: (event, props) => {
      if (!client.optedOut) sent.push({ event, props: { ...superProperties, ...props } });
    },
    screen: (name, props) => {
      if (!client.optedOut)
        sent.push({ event: `$screen ${name}`, props: { ...superProperties, ...props } });
    },
    identify: (userId, props) => {
      calls.push(['identify', userId, props]);
    },
    reset: () => {
      calls.push(['reset']);
      superProperties = {};
      client.optedOut = false;
    },
    register: (props) => {
      calls.push(['register', props]);
      superProperties = { ...superProperties, ...props };
    },
    optIn: () => {
      calls.push(['optIn']);
      client.optedOut = false;
    },
    optOut: () => {
      calls.push(['optOut']);
      client.optedOut = true;
    },
  };
  return { client, sent, calls };
}

function memoryConsent(initial: string | null = null): ConsentStore & { value: string | null } {
  const store = {
    value: initial,
    read: async () => store.value,
    write: async (value: string) => {
      store.value = value;
    },
  };
  return store;
}

const unreadable: ConsentStore = {
  read: () => Promise.reject(new Error('storage is unavailable')),
  write: () => Promise.reject(new Error('storage is unavailable')),
};

const now = () => new Date('2026-12-19T10:00:00.000Z');

function setup({
  consent = memoryConsent('on'),
  appEnv = 'staging',
}: {
  consent?: ConsentStore;
  appEnv?: 'development' | 'staging' | 'production';
} = {}) {
  const fake = fakeClient();
  const start = jest.fn(() => fake.client);
  const analytics = createAnalytics({ start, consent, appEnv, now });
  return { ...fake, start, analytics };
}

describe('createAnalytics', () => {
  it.each([
    ['development', 'development'],
    ['preview', 'staging'],
    [undefined, 'production'],
  ] as const)(
    'tags every event from an APP_VARIANT=%s build with app_env=%s',
    async (variant, appEnv) => {
      const { analytics, sent } = setup({ appEnv: appEnvFromVariant(variant, false) });
      await analytics.init();

      analytics.track('signed_in', { method: 'email' });
      analytics.trackScreen('/search', { path: '/search' });

      expect(sent).toEqual([
        { event: 'signed_in', props: { app_env: appEnv, method: 'email' } },
        { event: '$screen /search', props: { app_env: appEnv, path: '/search' } },
      ]);
    },
  );

  it('sends nothing, and does not start PostHog, before the stored answer has been read', () => {
    const { analytics, start } = setup();

    analytics.track('signed_in', { method: 'email' });
    analytics.trackScreen('/');
    analytics.identify('user-1', { username: 'ada' });

    expect(start).not.toHaveBeenCalled();
  });

  it('reads the stored answer once', async () => {
    const consent = memoryConsent();
    const read = jest.spyOn(consent, 'read');
    const { analytics } = setup({ consent });

    await analytics.init();
    await analytics.init();

    expect(read).toHaveBeenCalledTimes(1);
  });

  it('records nothing, and never starts PostHog, for a User who opted out', async () => {
    const { analytics, start } = setup({ consent: memoryConsent('off') });
    await analytics.init();

    analytics.track('signed_in', { method: 'email' });
    analytics.trackScreen('/');
    analytics.identify('user-1', { username: 'ada' });
    analytics.resetIdentity();

    expect(analytics.enabled()).toBe(false);
    expect(start).not.toHaveBeenCalled();
  });

  it('stops recording the moment the User opts out, and remembers it', async () => {
    const consent = memoryConsent('on');
    const { analytics, sent, client } = setup({ consent });
    await analytics.init();
    analytics.track('signed_in', { method: 'email' });

    const written = analytics.setEnabled(false);
    analytics.track('signed_out');
    await written;

    expect(sent.map(({ event }) => event)).toEqual(['signed_in']);
    expect(client.optedOut).toBe(true);
    expect(consent.value).toBe('off');
    expect(analytics.enabled()).toBe(false);
  });

  it('records again once the User opts back in, starting with the event in the same handler', async () => {
    const consent = memoryConsent('off');
    const { analytics, sent } = setup({ consent });
    await analytics.init();

    const written = analytics.setEnabled(true);
    analytics.track('setting_changed', { setting: 'analytics', value: 'on' });
    await written;

    expect(sent).toEqual([
      {
        event: 'setting_changed',
        props: { app_env: 'staging', setting: 'analytics', value: 'on' },
      },
    ]);
    expect(consent.value).toBe('on');
  });

  it('keeps the choice for this session when the device will not store it', async () => {
    const { analytics, sent } = setup({ consent: unreadable });
    await analytics.init();

    await analytics.setEnabled(false);
    analytics.track('signed_out');

    expect(analytics.enabled()).toBe(false);
    expect(sent).toEqual([]);
  });

  it('does nothing without a PostHog key', async () => {
    const analytics = createAnalytics({
      start: () => null,
      consent: memoryConsent('on'),
      appEnv: 'production',
      now,
    });
    await analytics.init();

    expect(() => {
      analytics.track('signed_out');
      analytics.trackScreen('/');
      analytics.identify('user-1', { username: 'ada' });
      analytics.resetIdentity();
    }).not.toThrow();
    await expect(analytics.setEnabled(false)).resolves.toBeUndefined();
    await expect(analytics.setEnabled(true)).resolves.toBeUndefined();
  });
});

describe('asking before counting', () => {
  it('asks a User who never answered, and counts nothing, nor starts PostHog, until they do', async () => {
    const { analytics, start } = setup({ consent: memoryConsent() });
    await analytics.init();

    analytics.track('signed_up', { method: 'email' });
    analytics.trackScreen('/');
    analytics.identify('user-1', { username: 'ada' });

    expect(analytics.answered()).toBe(false);
    expect(analytics.enabled()).toBe(false);
    expect(start).not.toHaveBeenCalled();
  });

  it('counts a User once they accept, and remembers it', async () => {
    const consent = memoryConsent();
    const { analytics, sent } = setup({ consent });
    await analytics.init();

    await analytics.setEnabled(true);
    analytics.track('signed_up', { method: 'email' });

    expect(analytics.answered()).toBe(true);
    expect(analytics.enabled()).toBe(true);
    expect(sent.map(({ event }) => event)).toEqual(['signed_up']);
    expect(consent.value).toBe('on');
  });

  it('does not ask again where the answer was yes', async () => {
    const { analytics } = setup({ consent: memoryConsent('on') });
    await analytics.init();

    expect(analytics.answered()).toBe(true);
    expect(analytics.enabled()).toBe(true);
  });

  it('remembers a refusal without starting PostHog, and stops asking', async () => {
    const consent = memoryConsent();
    const { analytics, start } = setup({ consent });
    await analytics.init();

    await analytics.setEnabled(false);
    analytics.track('signed_in', { method: 'email' });

    expect(start).not.toHaveBeenCalled();
    expect(consent.value).toBe('off');
    expect(analytics.answered()).toBe(true);
    expect(analytics.enabled()).toBe(false);
  });

  it('counts nothing, and keeps asking, where the stored answer cannot be read', async () => {
    const { analytics, start } = setup({ consent: unreadable });
    await analytics.init();

    analytics.track('signed_out');

    expect(analytics.answered()).toBe(false);
    expect(analytics.enabled()).toBe(false);
    expect(start).not.toHaveBeenCalled();
  });

  it('counts nothing for an answer it does not know', async () => {
    const { analytics } = setup({ consent: memoryConsent('yes') });
    await analytics.init();

    expect(analytics.answered()).toBe(false);
    expect(analytics.enabled()).toBe(false);
  });

  it('keeps off, without asking, a User who turned it off before', async () => {
    const { analytics, start } = setup({ consent: memoryConsent('off') });
    await analytics.init();

    expect(analytics.answered()).toBe(true);
    expect(analytics.enabled()).toBe(false);
    expect(start).not.toHaveBeenCalled();
  });

  it('leaves Error Reports anonymous before an answer', async () => {
    const setPerson = jest.fn();
    const analytics = createAnalytics({
      start: () => fakeClient().client,
      consent: memoryConsent(),
      appEnv: 'staging',
      errorReports: {
        setPerson,
        navigated: () => undefined,
        tracked: () => undefined,
        reportAuthFailure: () => undefined,
      },
      now,
    });
    await analytics.init();

    analytics.identify('user-1', { username: 'ada' });

    expect(setPerson).toHaveBeenLastCalledWith('user-1', false);
  });
});

describe('identifying the signed-in User', () => {
  it('identifies the User by their id and Username only', async () => {
    const { analytics, calls } = setup();
    await analytics.init();
    calls.length = 0;

    analytics.identify('user-1', { username: 'ada' });
    analytics.identify('user-2', { username: null });

    expect(calls).toEqual([
      [
        'identify',
        'user-1',
        { username: 'ada', $set_once: { first_seen_at: '2026-12-19T10:00:00.000Z' } },
      ],
      ['identify', 'user-2', { $set_once: { first_seen_at: '2026-12-19T10:00:00.000Z' } }],
    ]);
  });

  it('forgets the User on sign-out, keeping app_env, so the next account starts as someone new', async () => {
    const { analytics, calls, sent } = setup({ appEnv: 'production' });
    await analytics.init();
    analytics.identify('user-1', { username: 'ada' });
    calls.length = 0;

    analytics.resetIdentity();
    analytics.track('signed_out');

    expect(calls).toEqual([['reset'], ['register', { app_env: 'production' }]]);
    expect(sent).toEqual([{ event: 'signed_out', props: { app_env: 'production' } }]);
  });

  it('opts out again after the sign-out reset when the User turned analytics off', async () => {
    const { analytics, calls, client } = setup();
    await analytics.init();
    await analytics.setEnabled(false);
    calls.length = 0;

    analytics.resetIdentity();

    expect(calls).toEqual([['reset'], ['register', { app_env: 'staging' }], ['optOut']]);
    expect(client.optedOut).toBe(true);
  });
});
