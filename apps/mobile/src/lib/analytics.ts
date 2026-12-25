import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Track } from '@watchline/client';
import { Constants, type MediaType } from '@watchline/domain';
import { postHogAnalytics } from './analyticsClient';
import { type AnalyticsClient, type AnalyticsProperties, createAnalytics } from './analyticsCore';
import { apiKey, appEnv, errorReports, host } from './errorReports';

export type { AnalyticsProperties } from './analyticsCore';

const CONSENT_KEY = 'watchline-analytics-consent';

const metroConsoleClient: AnalyticsClient = {
  capture: (event, props) => console.log('[analytics]', event, props ?? ''),
  screen: (name, props) => console.log('[analytics] $screen', name, props ?? ''),
  identify: () => undefined,
  reset: () => undefined,
  dropQueue: () => undefined,
  register: () => undefined,
  optIn: () => undefined,
  optOut: () => undefined,
};

function startPostHog(): AnalyticsClient | null {
  if (!apiKey) return __DEV__ ? metroConsoleClient : null;
  return postHogAnalytics({ apiKey, host, appEnv });
}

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
export const isAnalyticsAnswered = analytics.answered;
export const setAnalyticsEnabled = analytics.setEnabled;
export const trackScreen = analytics.trackScreen;
export const identify = analytics.identify;
export const resetIdentity = analytics.resetIdentity;
export const dropQueuedUsage = analytics.dropQueuedUsage;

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

type RouteParams = Record<string, string | string[] | undefined>;

export interface ScreenEvent {
  name: string;
  props: AnalyticsProperties;
}

function singleParam(value: string | string[] | undefined): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

function isMediaType(value: string | undefined): value is MediaType {
  return Constants.public.Enums.media_type.some((mediaType) => mediaType === value);
}

const screenPropsByRoute: Record<string, (params: RouteParams) => AnalyticsProperties> = {
  '/media/[id]': (params) => {
    const id = singleParam(params.id);
    const type = singleParam(params.type);
    return {
      ...(id && /^\d+$/.test(id) ? { tmdb_id: Number(id) } : {}),
      ...(isMediaType(type) ? { media_type: type } : {}),
    };
  },
};

export function screenEvent(pathname: string, params: RouteParams): ScreenEvent {
  const name = screenNameFromPath(pathname);
  return { name, props: screenPropsByRoute[name]?.(params) ?? {} };
}
