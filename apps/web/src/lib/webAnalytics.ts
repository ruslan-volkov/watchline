import { useEffect } from 'react';

import { useAuth } from '@watchline/client';

import type { WebBuild } from '../feedback/webFeedbackContext';
import { type AnalyticsClient, createAnalytics, loadingClient } from './analytics';
import { type PostHogSetup, postHogClient } from './posthogClient';
import { type ErrorReportSource, postHogConfig } from './posthogConfig';

const CONSENT_KEY = 'watchline-analytics-consent';

async function startPostHog(
  setup: PostHogSetup,
  source: ErrorReportSource,
): Promise<AnalyticsClient> {
  const { posthog } = await import('posthog-js');
  return postHogClient(posthog, setup, source);
}

const config = postHogConfig(import.meta.env);
const reportsErrors = Boolean(config?.options.capture_exceptions);

export const webBuild: WebBuild = {
  release: import.meta.env.VITE_RELEASE ?? 'unknown',
  appEnv: config?.appEnv ?? 'development',
};

const anonymousId = crypto.randomUUID();
let route: string | null = null;

const errorReports: ErrorReportSource = {
  analyticsOn: () => analytics.enabled(),
  errorReportContext: () =>
    config && reportsErrors
      ? {
          release: webBuild.release,
          appEnv: config.appEnv,
          route,
          identity: analytics.errorIdentity(),
          anonymousId,
        }
      : null,
};

export const analytics = createAnalytics({
  start: () => (config ? loadingClient(() => startPostHog(config, errorReports)) : null),
  appEnv: webBuild.appEnv,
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
  const { session, initializing } = useAuth();
  useEffect(() => {
    if (!initializing) analytics.setSession(session);
  }, [initializing, session]);
}
