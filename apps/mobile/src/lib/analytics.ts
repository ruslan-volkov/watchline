import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import PostHog from 'posthog-react-native';
import type { Track } from '@watchline/client';
import {
  type AnalyticsClient,
  type AnalyticsProperties,
  appEnvFromVariant,
  createAnalytics,
} from './analyticsCore';
import { postHogErrorReports } from './errorReportsClient';
import { createErrorReports } from './errorReportsCore';

export type { AnalyticsProperties } from './analyticsCore';

const apiKey = process.env.EXPO_PUBLIC_POSTHOG_KEY;
const host = process.env.EXPO_PUBLIC_POSTHOG_HOST ?? 'https://eu.i.posthog.com';

const CONSENT_KEY = 'watchline-analytics-consent';

const appVariant = Constants.expoConfig?.extra?.appVariant as string | undefined;

const metroConsoleClient: AnalyticsClient = {
  capture: (event, props) => console.log('[analytics]', event, props ?? ''),
  screen: (name, props) => console.log('[analytics] $screen', name, props ?? ''),
  identify: () => undefined,
  reset: () => undefined,
  register: () => undefined,
  optIn: () => undefined,
  optOut: () => undefined,
};

function startPostHog(): AnalyticsClient | null {
  if (!apiKey) return __DEV__ ? metroConsoleClient : null;
  return new PostHog(apiKey, {
    host,
    // Defaults, spelled out because they matter here: events batch up to 20 or
    // 10s, and queue to disk in between, so a kill or a tunnel doesn't lose a
    // session's worth of actions.
    flushAt: 20,
    flushInterval: 10_000,
    captureAppLifecycleEvents: true,
  });
}

const appEnv = appEnvFromVariant(appVariant, __DEV__);

const errorReports = createErrorReports({
  start: postHogErrorReports({ apiKey, host, storage: AsyncStorage }),
  appEnv,
  release: Constants.expoConfig?.version ?? 'unknown',
});

export const errorReportClient = errorReports.client;

const analytics = createAnalytics({
  start: startPostHog,
  consent: {
    read: () => AsyncStorage.getItem(CONSENT_KEY),
    write: (value) => AsyncStorage.setItem(CONSENT_KEY, value),
  },
  appEnv,
  errorReports,
});

export const initAnalytics = analytics.init;
export const isAnalyticsEnabled = analytics.enabled;
export const setAnalyticsEnabled = analytics.setEnabled;
export const trackScreen = analytics.trackScreen;
export const identify = analytics.identify;
export const resetIdentity = analytics.resetIdentity;

export const track: Track = (...args) => {
  const [event, props] = args as [string, AnalyticsProperties | undefined];
  analytics.track(event, props);
};

export function screenNameFromPath(pathname: string): string {
  if (pathname === '/' || pathname === '') return '/';
  return pathname
    .split('/')
    .map((segment) =>
      /^\d+$/.test(segment) ||
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(segment)
        ? '[id]'
        : segment,
    )
    .join('/');
}
