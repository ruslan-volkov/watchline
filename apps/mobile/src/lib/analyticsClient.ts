import PostHog, { type PostHogCustomStorage } from 'posthog-react-native';

import type { AppEnv } from './analyticsCore';

type Properties = Record<string, unknown>;

interface CaptureEvent {
  event: string;
  properties?: Properties;
  $set?: Properties;
  $set_once?: Properties;
}

const isAddressKey = (key: string) => /(url|referrer)$/i.test(key);

const withoutQuery = (value: unknown) =>
  typeof value === 'string' ? value.split(/[?#]/, 1)[0] : value;

function scrub<P extends Properties | undefined>(properties: P): P {
  if (!properties) return properties;
  return Object.fromEntries(
    Object.entries(properties).map(([key, value]) => [
      key,
      isAddressKey(key) ? withoutQuery(value) : value,
    ]),
  ) as P;
}

function withoutAddressQueries<E extends CaptureEvent>(event: E): E {
  return {
    ...event,
    properties: scrub(event.properties),
    ...(event.$set ? { $set: scrub(event.$set) } : {}),
    ...(event.$set_once ? { $set_once: scrub(event.$set_once) } : {}),
  };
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
}): PostHog {
  const reportsNativeCrashes = appEnv !== 'development';
  return new PostHog(apiKey, {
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
