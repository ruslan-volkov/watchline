import type { ErrorReports } from './errorReportsCore';

export type AppEnv = 'development' | 'staging' | 'production';

export function appEnvFromVariant(variant: string | undefined, dev: boolean): AppEnv {
  if (dev || variant === 'development') return 'development';
  if (variant === 'preview') return 'staging';
  return 'production';
}

type PropertyValue =
  | string
  | number
  | boolean
  | null
  | PropertyValue[]
  | { [key: string]: PropertyValue };

export type AnalyticsProperties = Record<string, PropertyValue>;

export type IdentifyProperties = {
  $set_once: { first_seen_at: string };
};

export interface AnalyticsClient {
  capture(event: string, props?: AnalyticsProperties): void;
  screen(name: string, props?: AnalyticsProperties): void;
  identify(userId: string, props: IdentifyProperties): void;
  reset(): void;
  dropQueue(): void;
  register(props: AnalyticsProperties): void;
  optIn(): void;
  optOut(): void;
}

export interface ConsentStore {
  read(): Promise<string | null>;
  write(value: 'on' | 'off'): Promise<void>;
}

export interface Analytics {
  init(): Promise<void>;
  enabled(): boolean;
  answered(): boolean;
  setEnabled(next: boolean): Promise<void>;
  track(event: string, props?: AnalyticsProperties): void;
  trackScreen(name: string, props?: AnalyticsProperties): void;
  identify(userId: string): void;
  resetIdentity(): void;
  dropQueuedUsage(): void;
}

type Answer = 'on' | 'off' | null;

const answerFrom = (stored: string | null): Answer =>
  stored === 'on' || stored === 'off' ? stored : null;

export function createAnalytics({
  start,
  consent: store,
  appEnv,
  errorReports,
  now = () => new Date(),
}: {
  start: () => AnalyticsClient | null;
  consent: ConsentStore;
  appEnv: AppEnv;
  errorReports?: ErrorReports;
  now?: () => Date;
}): Analytics {
  let client: AnalyticsClient | null = null;
  let answer: Answer = null;
  let person: string | null = null;
  let reading: Promise<void> | null = null;

  const ensureClient = () => {
    if (client) return client;
    client = start();
    client?.register({ app_env: appEnv });
    return client;
  };

  const sharesUsage = () => answer === 'on';
  const sending = () => (sharesUsage() ? client : null);

  return {
    init() {
      reading ??= (async () => {
        let stored: string | null = null;
        try {
          stored = await store.read();
        } catch {}
        answer ??= answerFrom(stored);
        if (sharesUsage()) ensureClient();
      })();
      return reading;
    },
    enabled: sharesUsage,
    answered: () => answer !== null,
    async setEnabled(next) {
      answer = next ? 'on' : 'off';
      errorReports?.setPerson(person, next);
      if (next) ensureClient()?.optIn();
      else client?.optOut();
      try {
        await store.write(next ? 'on' : 'off');
      } catch {}
    },
    track(event, props) {
      errorReports?.tracked(event);
      sending()?.capture(event, props);
    },
    trackScreen(name, props) {
      errorReports?.navigated(name);
      sending()?.screen(name, props);
    },
    identify(userId) {
      person = userId;
      errorReports?.setPerson(userId, sharesUsage());
      sending()?.identify(userId, {
        $set_once: { first_seen_at: now().toISOString() },
      });
    },
    dropQueuedUsage() {
      client?.dropQueue();
    },
    resetIdentity() {
      person = null;
      errorReports?.setPerson(null, sharesUsage());
      if (!client) return;
      client.reset();
      client.register({ app_env: appEnv });
      if (!sharesUsage()) client.optOut();
    },
  };
}
