import { Linking } from 'react-native';

import { type ConsentStore, createAnalytics } from './analyticsCore';
import { postHogAnalytics } from './analyticsClient';
import {
  memoryStorage,
  postHogAccepts,
  settled,
  shutDownAfterTheTest,
  shutDownStartedClients,
} from './fakePostHog';

jest.mock('@posthog/react-native-plugin', () =>
  jest.requireActual('./fakePostHog').fakeNativePlugin(),
);

type NativeSetupCall = [
  sessionId: string,
  sdkOptions: { optOut: boolean },
  pluginConfig: {
    errorTracking: { nativeAutocapture: boolean };
    push: { capturePushNotificationSubscriptions: boolean; capturePushNotificationOpened: boolean };
  },
];

const nativeSdk = jest.requireMock('@posthog/react-native-plugin') as {
  setup: jest.Mock<Promise<void>, NativeSetupCall>;
  setOptOut: jest.Mock<Promise<void>, [boolean]>;
};

function memoryConsent(initial: string | null): ConsentStore {
  let value = initial;
  return {
    read: async () => value,
    write: async (next) => {
      value = next;
    },
  };
}

function launch({
  consent = 'on',
  appEnv = 'staging',
}: {
  consent?: string | null;
  appEnv?: 'development' | 'staging' | 'production';
} = {}) {
  return createAnalytics({
    start: () => {
      return shutDownAfterTheTest(
        postHogAnalytics({
          apiKey: 'phc_test',
          host: 'https://eu.i.posthog.com',
          appEnv,
          storage: memoryStorage(),
        }),
      );
    },
    consent: memoryConsent(consent),
    appEnv,
  });
}

const nativeSetup = () => nativeSdk.setup.mock.calls.at(-1);
const nativeOptedOut = () => nativeSdk.setOptOut.mock.calls.at(-1)?.[0];

beforeEach(() => {
  globalThis.fetch = postHogAccepts;
  jest.clearAllMocks();
});

afterEach(shutDownStartedClients);

describe('native crashes, on the analytics client', () => {
  it('are captured for a person who shares usage statistics', async () => {
    const analytics = launch();
    await analytics.init();
    await settled();

    const [, sdkOptions, pluginConfig] = nativeSetup() ?? [];
    expect(pluginConfig?.errorTracking.nativeAutocapture).toBe(true);
    expect(sdkOptions?.optOut).toBe(false);
    expect(nativeOptedOut()).toBe(false);
  });

  it('are never captured for a person who turned usage statistics off before launch', async () => {
    const analytics = launch({ consent: 'off' });
    await analytics.init();
    await settled();

    expect(nativeSdk.setup).not.toHaveBeenCalled();
  });

  it('stop the moment the person turns usage statistics off', async () => {
    const analytics = launch();
    await analytics.init();
    await settled();

    await analytics.setEnabled(false);
    await settled();

    expect(nativeOptedOut()).toBe(true);
  });

  it('stay off after the sign-out reset for a person who turned usage statistics off', async () => {
    const analytics = launch();
    await analytics.init();
    analytics.identify('user-1');
    await settled();
    await analytics.setEnabled(false);
    await settled();

    analytics.resetIdentity();
    await settled();

    expect(nativeOptedOut()).toBe(true);
  });

  it('start again once the person turns usage statistics back on', async () => {
    const analytics = launch();
    await analytics.init();
    await settled();
    await analytics.setEnabled(false);
    await settled();

    await analytics.setEnabled(true);
    await settled();

    expect(nativeOptedOut()).toBe(false);
  });

  it('are not captured by a development build', async () => {
    const analytics = launch({ appEnv: 'development' });
    await analytics.init();
    await settled();

    expect(nativeSdk.setup).not.toHaveBeenCalled();
  });

  it('come without push notification tracking', async () => {
    const analytics = launch();
    await analytics.init();
    await settled();

    const [, , pluginConfig] = nativeSetup() ?? [];
    expect(pluginConfig?.push).toMatchObject({
      capturePushNotificationSubscriptions: false,
      capturePushNotificationOpened: false,
    });
  });
});

describe('usage events queued on the device', () => {
  const sentEvents = async () => {
    const bodies = postHogAccepts.mock.calls.map((call) => {
      const [, init] = call as unknown as [string, RequestInit | undefined];
      return String(init?.body ?? '');
    });
    return bodies.filter((body) => body.includes('"batch"')).join('\n');
  };

  it('are never sent once the account is deleted, while later ones still are', async () => {
    const analytics = launch();
    await analytics.init();
    analytics.identify('user-1');
    analytics.track('entry_removed');
    await settled();

    analytics.dropQueuedUsage();
    analytics.resetIdentity();
    analytics.track('signed_out');
    await shutDownStartedClients();

    const sent = await sentEvents();
    expect(sent).not.toContain('entry_removed');
    expect(sent).not.toContain('user-1');
    expect(sent).toContain('signed_out');
  });

  it('are sent on sign-out', async () => {
    const analytics = launch();
    await analytics.init();
    analytics.identify('user-1');
    analytics.track('signed_out');
    await settled();

    analytics.resetIdentity();
    await shutDownStartedClients();

    expect(await sentEvents()).toContain('signed_out');
  });
});

type SentEvent = {
  event: string;
  properties?: Record<string, unknown>;
};

function launchedFrom(initialUrl: string | null) {
  jest.spyOn(Linking, 'getInitialURL').mockResolvedValue(initialUrl);
  const client = shutDownAfterTheTest(
    postHogAnalytics({
      apiKey: 'phc_test',
      host: 'https://eu.i.posthog.com',
      appEnv: 'staging',
      storage: memoryStorage(),
    }),
  );
  const sent: SentEvent[] = [];
  for (const topic of ['capture', 'identify'])
    client.on(topic, (message: SentEvent) => sent.push(message));
  const named = (event: string) => sent.find((message) => message.event === event);
  return { client, sent, named };
}

describe('what leaves the device, on the analytics client', () => {
  it.each([
    'watchline://confirm#access_token=secret-access&refresh_token=secret-refresh&type=signup',
    'watchlinestaging://confirm?code=secret-code',
  ])('is a launch without the address that caused it: %s', async (address) => {
    const { sent, named } = launchedFrom(address);
    await settled();

    expect(named('Application Opened')).toBeDefined();
    expect(JSON.stringify(sent)).not.toContain('secret-');
  });

  it('is no event nobody listed, and no property nobody listed', async () => {
    const { client, sent, named } = launchedFrom(null);
    await settled();

    client.capture('added_by_an_upgrade', { method: 'email' });
    client.capture('signed_in', { method: 'email', added_by_an_upgrade: 'secret' });

    expect(named('added_by_an_upgrade')).toBeUndefined();
    expect(named('signed_in')?.properties).toMatchObject({ method: 'email' });
    expect(JSON.stringify(sent)).not.toContain('added_by_an_upgrade');
  });

  it('is only the listed properties the SDK adds', async () => {
    const { client, named } = launchedFrom(null);
    client.register({ app_env: 'staging' });
    await settled();

    client.screen('/media/[id]', { tmdb_id: 550, media_type: 'movie' });

    expect(Object.keys(named('$screen')?.properties ?? {}).sort()).toEqual([
      '$app_build',
      '$app_version',
      '$device_type',
      '$is_identified',
      '$lib',
      '$lib_version',
      '$os_name',
      '$os_version',
      '$process_person_profile',
      '$screen_name',
      '$session_id',
      'app_env',
      'media_type',
      'tmdb_id',
    ]);
  });

  it('still joins the earlier anonymous events to the person who signs in', async () => {
    const { client, named } = launchedFrom(null);
    await settled();
    const anonymousId = client.getDistinctId();

    client.identify('user-1', { $set_once: { first_seen_at: '2026-12-25T10:00:00.000Z' } });

    expect(named('$identify')).toMatchObject({
      distinct_id: 'user-1',
      properties: {
        $anon_distinct_id: anonymousId,
        $set_once: { first_seen_at: '2026-12-25T10:00:00.000Z' },
      },
    });
  });
});
