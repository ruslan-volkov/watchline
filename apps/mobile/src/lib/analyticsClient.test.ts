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
    analytics.track('queued_before_deletion');
    await settled();

    analytics.dropQueuedUsage();
    analytics.resetIdentity();
    analytics.track('sent_after_deletion');
    await shutDownStartedClients();

    const sent = await sentEvents();
    expect(sent).not.toContain('queued_before_deletion');
    expect(sent).not.toContain('user-1');
    expect(sent).toContain('sent_after_deletion');
  });

  it('are sent on sign-out', async () => {
    const analytics = launch();
    await analytics.init();
    analytics.identify('user-1');
    analytics.track('queued_before_sign_out');
    await settled();

    analytics.resetIdentity();
    await shutDownStartedClients();

    expect(await sentEvents()).toContain('queued_before_sign_out');
  });
});

type SentEvent = {
  event: string;
  properties?: Record<string, unknown>;
  $set?: Record<string, unknown>;
  $set_once?: Record<string, unknown>;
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
  client.on('capture', (message: SentEvent) => sent.push(message));
  return { client, sent };
}

const applicationOpened = (sent: SentEvent[]) =>
  sent.find((message) => message.event === 'Application Opened');

describe('addresses, on the analytics client', () => {
  it('leave a confirmation link without the session tokens in its fragment', async () => {
    const { sent } = launchedFrom(
      'watchline://confirm#access_token=secret-access&refresh_token=secret-refresh&type=signup',
    );
    await settled();

    expect(applicationOpened(sent)?.properties?.url).toBe('watchline://confirm');
    expect(JSON.stringify(sent)).not.toContain('secret-');
  });

  it('leave a confirmation link without the code in its query', async () => {
    const { sent } = launchedFrom('watchlinestaging://confirm?code=secret-code');
    await settled();

    expect(applicationOpened(sent)?.properties?.url).toBe('watchlinestaging://confirm');
    expect(JSON.stringify(sent)).not.toContain('secret-code');
  });

  it('still send an ordinary launch', async () => {
    const { sent } = launchedFrom(null);
    await settled();

    expect(applicationOpened(sent)).toBeDefined();
    expect(applicationOpened(sent)?.properties).not.toHaveProperty('url');
  });

  it('are cleaned in the person properties too', async () => {
    const { client, sent } = launchedFrom(null);
    await settled();

    client.capture('signed_up', {
      $set: { last_url: 'watchline://confirm#access_token=secret-set' },
      $set_once: { initial_referrer: 'https://example.com/?code=secret-once' },
    });

    const signedUp = sent.find((message) => message.event === 'signed_up');
    expect(signedUp?.$set ?? signedUp?.properties?.$set).toEqual({
      last_url: 'watchline://confirm',
    });
    expect(signedUp?.$set_once ?? signedUp?.properties?.$set_once).toEqual({
      initial_referrer: 'https://example.com/',
    });
    expect(JSON.stringify(sent)).not.toContain('secret');
  });
});
