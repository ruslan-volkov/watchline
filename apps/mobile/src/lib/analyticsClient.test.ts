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
