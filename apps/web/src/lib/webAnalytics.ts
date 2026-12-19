import { useSyncExternalStore } from 'react';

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
    opt_out_capturing: () => posthog.opt_out_capturing(),
    opt_in_capturing: () => posthog.opt_in_capturing({ captureEventName: false }),
  };
}

export const analytics = createAnalytics({
  start: () => {
    const config = postHogConfig(import.meta.env);
    return config ? loadingClient(() => startPostHog(config)) : null;
  },
  consent: {
    read: () => localStorage.getItem(CONSENT_KEY),
    write: (value) => localStorage.setItem(CONSENT_KEY, value),
  },
});

export function useAnalyticsConsent(): boolean {
  return useSyncExternalStore(analytics.subscribe, analytics.enabled);
}
