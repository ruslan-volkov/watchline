import type { PostHog } from 'posthog-js';

import type { AnalyticsClient } from './analytics';
import { beforeSend, type ErrorReportSource, type postHogConfig } from './posthogConfig';

export type PostHogSetup = NonNullable<ReturnType<typeof postHogConfig>>;

function discardUnsent(posthog: PostHog): void {
  posthog.reset();
  posthog.stopExceptionAutocapture();
  posthog.__loaded = false;
}

export function postHogClient(
  sdk: PostHog,
  { key, appEnv, options }: PostHogSetup,
  source: ErrorReportSource,
): AnalyticsClient {
  const start = (name?: string): PostHog => {
    const started = sdk.init(key, { ...options, before_send: beforeSend(source) }, name);
    started.register({ app_env: appEnv });
    if (started.has_opted_out_capturing()) started.opt_in_capturing({ captureEventName: false });
    return started;
  };

  let posthog = start();
  let drops = 0;

  return {
    capture: (event, props) => {
      posthog.capture(event, props);
    },
    captureException: (error, properties) => {
      posthog.captureException(error, properties);
    },
    identify: (userId, { $set_once }) => posthog.identify(userId, undefined, $set_once),
    reset: () => {
      if (posthog.get_property('$user_state') === 'identified') posthog.reset();
    },
    register: (props) => posthog.register(props),
    dropQueue: () => {
      discardUnsent(posthog);
      drops += 1;
      posthog = start(`after-drop-${drops}`);
    },
  };
}
