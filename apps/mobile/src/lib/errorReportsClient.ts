import PostHog, { type PostHogCustomStorage } from 'posthog-react-native';

import type { BeforeSend } from './errorReportsCore';

const STORAGE_PREFIX = 'watchline-error-reports:';

function separateStorage(storage: PostHogCustomStorage): PostHogCustomStorage {
  return {
    getItem: (key) => storage.getItem(`${STORAGE_PREFIX}${key}`),
    setItem: (key, value) => storage.setItem(`${STORAGE_PREFIX}${key}`, value),
  };
}

export function postHogErrorReports({
  apiKey,
  host,
  storage,
}: {
  apiKey: string | undefined;
  host: string;
  storage: PostHogCustomStorage | null;
}) {
  return (beforeSend: BeforeSend): PostHog | null => {
    if (!apiKey) return null;
    const client = new PostHog(apiKey, {
      host,
      ...(storage
        ? { customStorage: separateStorage(storage) }
        : { persistence: 'memory' as const }),
      captureAppLifecycleEvents: false,
      preloadFeatureFlags: false,
      disableSurveys: true,
      capturePushNotificationSubscriptions: false,
      capturePushNotificationOpened: false,
      errorTracking: {
        autocapture: { uncaughtExceptions: true, unhandledRejections: true, console: false },
      },
      before_send: (event) => {
        const report = beforeSend(event);
        return report
          ? {
              uuid: event.uuid,
              timestamp: event.timestamp,
              event: report.event,
              properties: Object.fromEntries(Object.entries(report.properties)),
            }
          : null;
      },
    });
    sendFatalErrorsWithoutTheNativeSdk(client);
    return client;
  };
}

function sendFatalErrorsWithoutTheNativeSdk(client: PostHog) {
  Object.defineProperty(client, '_isFatalJsCaptureNativeEnabled', { value: () => false });
}
