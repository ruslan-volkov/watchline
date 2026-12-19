import { useEffect, useSyncExternalStore } from 'react';

import { useAuth } from '@watchline/client';

import { type AnalyticsClient, createAnalytics, loadingClient } from './analytics';
import { postHogConfig } from './posthogConfig';

const CONSENT_KEY = 'watchline-analytics-consent';

async function startPostHog(
  config: NonNullable<ReturnType<typeof postHogConfig>>,
): Promise<AnalyticsClient> {
  const { posthog } = await import('posthog-js');
  posthog.init(config.key, config.options);
  posthog.register({ app_env: config.appEnv });
  if (posthog.has_opted_out_capturing()) posthog.opt_in_capturing({ captureEventName: false });
  return {
    capture: (event, props) => {
      posthog.capture(event, props);
    },
    identify: (userId, { $set_once, ...set }) => posthog.identify(userId, set, $set_once),
    reset: () => {
      if (posthog.get_property('$user_state') === 'identified') posthog.reset();
    },
    register: (props) => posthog.register(props),
    opt_out_capturing: () => posthog.opt_out_capturing(),
    opt_in_capturing: () => posthog.opt_in_capturing({ captureEventName: false }),
  };
}

const config = postHogConfig(import.meta.env);

export const analytics = createAnalytics({
  start: () => (config ? loadingClient(() => startPostHog(config)) : null),
  appEnv: config?.appEnv ?? 'development',
  consent: {
    read: () => localStorage.getItem(CONSENT_KEY),
    write: (value) => localStorage.setItem(CONSENT_KEY, value),
  },
});

export function useAnalyticsConsent(): boolean {
  return useSyncExternalStore(analytics.subscribe, analytics.enabled);
}

export function useAnalyticsIdentity(): void {
  const { session, profile, initializing } = useAuth();
  const username = profile?.username ?? null;
  useEffect(() => {
    if (!initializing) analytics.setSession(session, username);
  }, [initializing, session, username]);
}
