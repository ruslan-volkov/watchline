import PostHog, { type PostHogCustomStorage } from 'posthog-react-native';

import type { AppEnv } from './analyticsCore';

type PersistedProperty = Parameters<PostHog['setPersistedProperty']>[0];
const QUEUE = 'queue' as PersistedProperty;

class DroppablePostHog extends PostHog {
  dropQueue(): void {
    this.setPersistedProperty(QUEUE, null);
  }
}

export function postHogAnalytics({
  apiKey,
  host,
  appEnv,
  storage,
}: {
  apiKey: string;
  host: string;
  appEnv: AppEnv;
  storage?: PostHogCustomStorage;
}): DroppablePostHog {
  const reportsNativeCrashes = appEnv !== 'development';
  return new DroppablePostHog(apiKey, {
    host,
    ...(storage ? { customStorage: storage } : {}),
    flushAt: 20,
    flushInterval: 10_000,
    captureAppLifecycleEvents: true,
    capturePushNotificationSubscriptions: false,
    capturePushNotificationOpened: false,
    errorTracking: {
      autocapture: {
        uncaughtExceptions: false,
        unhandledRejections: false,
        console: false,
        nativeCrashes: reportsNativeCrashes,
        androidNdkCrashes: reportsNativeCrashes,
      },
    },
  });
}
