import { useEffect } from 'react';

import { useAuth } from '@watchline/client';

import { type AnalyticsClient, createAnalytics, loadingClient } from './analytics';
import { beforeSend, type ErrorReportSource, postHogConfig } from './posthogConfig';

const CONSENT_KEY = 'watchline-analytics-consent';

type Config = NonNullable<ReturnType<typeof postHogConfig>>;

async function startPostHog(config: Config, source: ErrorReportSource): Promise<AnalyticsClient> {
  const { posthog } = await import('posthog-js');
  posthog.init(config.key, { ...config.options, before_send: beforeSend(source) });
  posthog.register({ app_env: config.appEnv });
  if (posthog.has_opted_out_capturing()) posthog.opt_in_capturing({ captureEventName: false });
  return {
    capture: (event, props) => {
      posthog.capture(event, props);
    },
    captureException: (error, properties) => {
      posthog.captureException(error, properties);
    },
    identify: (userId, { $set_once, ...set }) => posthog.identify(userId, set, $set_once),
    reset: () => {
      if (posthog.get_property('$user_state') === 'identified') posthog.reset();
    },
    register: (props) => posthog.register(props),
  };
}

const config = postHogConfig(import.meta.env);
const reportsErrors = Boolean(config?.options.capture_exceptions);

const anonymousId = crypto.randomUUID();
let route: string | null = null;

const errorReports: ErrorReportSource = {
  analyticsOn: () => analytics.enabled(),
  errorReportContext: () =>
    config && reportsErrors
      ? {
          release: import.meta.env.VITE_RELEASE ?? 'unknown',
          appEnv: config.appEnv,
          route,
          identity: analytics.errorIdentity(),
          anonymousId,
        }
      : null,
};

export const analytics = createAnalytics({
  start: () => (config ? loadingClient(() => startPostHog(config, errorReports)) : null),
  appEnv: config?.appEnv ?? 'development',
  reportsErrors,
  consent: {
    read: () => localStorage.getItem(CONSENT_KEY),
    write: (value) => localStorage.setItem(CONSENT_KEY, value),
  },
});

export function followRoute(template: string | null): void {
  route = template;
}

export function useAnalyticsIdentity(): void {
  const { session, profile, initializing } = useAuth();
  const username = profile?.username ?? null;
  useEffect(() => {
    if (!initializing) analytics.setSession(session, username);
  }, [initializing, session, username]);
}
