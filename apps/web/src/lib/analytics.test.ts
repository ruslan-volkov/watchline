import {
  type AnalyticsClient,
  type ConsentStore,
  createAnalytics,
  loadingClient,
} from './analytics';

function fakeClient() {
  const sent: { event: string; props?: Record<string, unknown> }[] = [];
  const client: AnalyticsClient & { optedOut: boolean } = {
    optedOut: false,
    capture: (event, props) => {
      if (!client.optedOut) sent.push({ event, props });
    },
    opt_out_capturing: () => {
      client.optedOut = true;
    },
    opt_in_capturing: () => {
      client.optedOut = false;
    },
  };
  return { client, sent };
}

function memoryConsent(initial: string | null = null): ConsentStore & { value: string | null } {
  const store = {
    value: initial,
    read: () => store.value,
    write: (value: string) => {
      store.value = value;
    },
  };
  return store;
}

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
    const analytics = createAnalytics({ start: () => client, consent: memoryConsent() });

    analytics.track('signed_up', { method: 'email' });

    expect(analytics.enabled()).toBe(true);
    expect(sent).toEqual([{ event: 'signed_up', props: { method: 'email' } }]);
  });

  it('counts a User whose stored answer cannot be read', () => {
    const { client, sent } = fakeClient();
    const analytics = createAnalytics({ start: () => client, consent: unreadable });

    analytics.track('signed_out');

    expect(analytics.enabled()).toBe(true);
    expect(sent).toEqual([{ event: 'signed_out', props: undefined }]);
  });

  it('records nothing, and never starts PostHog, for a User who opted out', () => {
    const start = jest.fn(() => fakeClient().client);
    const analytics = createAnalytics({ start, consent: memoryConsent('off') });

    analytics.track('signed_in', { method: 'email' });

    expect(analytics.enabled()).toBe(false);
    expect(start).not.toHaveBeenCalled();
  });

  it('stops recording the moment the User opts out, and remembers it', () => {
    const { client, sent } = fakeClient();
    const consent = memoryConsent();
    const analytics = createAnalytics({ start: () => client, consent });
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
    const analytics = createAnalytics({ start: () => client, consent });

    analytics.setEnabled(true);
    analytics.track('setting_changed', { setting: 'analytics', value: 'on' });

    expect(sent).toEqual([
      { event: 'setting_changed', props: { setting: 'analytics', value: 'on' } },
    ]);
    expect(consent.value).toBe('on');
  });

  it('keeps the choice for this visit when the browser will not store it', () => {
    const { client, sent } = fakeClient();
    const analytics = createAnalytics({ start: () => client, consent: unreadable });

    analytics.setEnabled(false);
    analytics.track('signed_out');

    expect(analytics.enabled()).toBe(false);
    expect(sent).toEqual([]);
  });

  it('does nothing without a PostHog key', () => {
    const analytics = createAnalytics({ start: () => null, consent: memoryConsent() });

    expect(() => analytics.track('signed_out')).not.toThrow();
    expect(() => analytics.setEnabled(false)).not.toThrow();
  });

  it('tells a subscriber when the choice changes', () => {
    const analytics = createAnalytics({ start: () => null, consent: memoryConsent() });
    const listener = jest.fn();
    const unsubscribe = analytics.subscribe(listener);

    analytics.setEnabled(false);
    unsubscribe();
    analytics.setEnabled(true);

    expect(listener).toHaveBeenCalledTimes(1);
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

  it('keeps an opt-out made while PostHog loaded', async () => {
    const { client, sent } = fakeClient();
    const loading = loadingClient(() => Promise.resolve(client));

    loading.capture('signed_in', { method: 'email' });
    loading.opt_out_capturing();
    loading.capture('signed_out');
    await flush();

    expect(sent.map(({ event }) => event)).toEqual(['signed_in']);
    expect(client.optedOut).toBe(true);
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
