import { withoutAddressQueries } from '@watchline/client';
import PostHog, { type PostHogCustomStorage, PostHogPersistedProperty } from 'posthog-react-native';

import type { AppEnv } from './analyticsCore';

class DroppablePostHog extends PostHog {
  dropQueue(): void {
    this.setPersistedProperty(PostHogPersistedProperty.Queue, null);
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
    before_send: withoutAddressQueries,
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
