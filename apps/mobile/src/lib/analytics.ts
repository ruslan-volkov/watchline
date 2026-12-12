import AsyncStorage from '@react-native-async-storage/async-storage';
import PostHog from 'posthog-react-native';
import type { Track } from '@watchline/client';

const apiKey = process.env.EXPO_PUBLIC_POSTHOG_KEY;
const host = process.env.EXPO_PUBLIC_POSTHOG_HOST ?? 'https://eu.i.posthog.com';

const CONSENT_KEY = 'watchline-analytics-consent';

/**
 * What PostHog accepts as a property value — mirrored here rather than imported
 * from `@posthog/core`, which is a transitive dependency and not part of the
 * SDK's public surface.
 */
type PropertyValue =
  | string
  | number
  | boolean
  | null
  | PropertyValue[]
  | { [key: string]: PropertyValue };

export type AnalyticsProperties = Record<string, PropertyValue>;

let client: PostHog | null = null;
let consent: boolean | null = null;

function ensureClient(): PostHog | null {
  if (client) return client;
  if (!apiKey) return null;

  client = new PostHog(apiKey, {
    host,
    // Defaults, spelled out because they matter here: events batch up to 20 or
    // 10s, and queue to disk in between, so a kill or a tunnel doesn't lose a
    // session's worth of actions.
    flushAt: 20,
    flushInterval: 10_000,
    captureAppLifecycleEvents: true,
  });

  client.register({ app_env: __DEV__ ? 'development' : 'production' });
  return client;
}

/**
 * Read the stored consent and bring the client up if it's granted. Called once
 * from AnalyticsProvider; until it resolves nothing is sent, so an opted-out
 * user never leaks a launch event through a race.
 */
export async function initAnalytics(): Promise<void> {
  if (consent !== null) return;
  let stored: string | null = null;
  try {
    stored = await AsyncStorage.getItem(CONSENT_KEY);
  } catch {}
  consent = stored !== 'off';
  if (consent) ensureClient();
}

export function isAnalyticsEnabled(): boolean {
  return consent !== false;
}

export async function setAnalyticsEnabled(next: boolean): Promise<void> {
  consent = next;
  // Take effect before the (awaited) write, so an event recorded in the same
  // handler as the switch flip still has a client to go out through.
  if (next) ensureClient()?.optIn();
  else client?.optOut();
  try {
    await AsyncStorage.setItem(CONSENT_KEY, next ? 'on' : 'off');
  } catch {}
}

export const track: Track = (...args) => {
  const [event, props] = args as [string, AnalyticsProperties | undefined];
  const ph = client;
  if (!ph) {
    if (__DEV__ && !apiKey) console.log('[analytics]', event, props ?? '');
    return;
  }
  ph.capture(event, props);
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

export function trackScreen(name: string, props?: AnalyticsProperties): void {
  if (!client) {
    if (__DEV__ && !apiKey) console.log('[analytics] $screen', name, props ?? '');
    return;
  }
  client.screen(name, props);
}

export function identify(userId: string, props?: { username?: string | null }): void {
  client?.identify(userId, {
    ...(props?.username ? { username: props.username } : {}),
    $set_once: { first_seen_at: new Date().toISOString() },
  });
}

/**
 * Forget the person on sign-out, so the next account on this device starts as
 * someone new. `reset()` also clears PostHog's own opt-out flag, so re-apply it.
 */
export function resetIdentity(): void {
  if (!client) return;
  client.reset();
  client.register({ app_env: __DEV__ ? 'development' : 'production' });
  if (consent === false) client.optOut();
}
