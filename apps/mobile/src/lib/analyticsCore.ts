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
  username?: string;
  $set_once: { first_seen_at: string };
};

export interface AnalyticsClient {
  capture(event: string, props?: AnalyticsProperties): void;
  screen(name: string, props?: AnalyticsProperties): void;
  identify(userId: string, props: IdentifyProperties): void;
  reset(): void;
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
  setEnabled(next: boolean): Promise<void>;
  track(event: string, props?: AnalyticsProperties): void;
  trackScreen(name: string, props?: AnalyticsProperties): void;
  identify(userId: string, props?: { username?: string | null }): void;
  resetIdentity(): void;
}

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
  let consent: boolean | null = null;
  let person: string | null = null;
  let reading: Promise<void> | null = null;

  const ensureClient = () => {
    if (client) return client;
    client = start();
    client?.register({ app_env: appEnv });
    return client;
  };

  const sending = () => (consent ? client : null);

  return {
    init() {
      reading ??= (async () => {
        let stored: string | null = null;
        try {
          stored = await store.read();
        } catch {}
        consent ??= stored !== 'off';
        if (consent) ensureClient();
      })();
      return reading;
    },
    enabled: () => consent !== false,
    async setEnabled(next) {
      consent = next;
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
    identify(userId, props) {
      person = userId;
      errorReports?.setPerson(userId, consent === true);
      sending()?.identify(userId, {
        ...(props?.username ? { username: props.username } : {}),
        $set_once: { first_seen_at: now().toISOString() },
      });
    },
    resetIdentity() {
      person = null;
      errorReports?.setPerson(null, consent === true);
      if (!client) return;
      client.reset();
      client.register({ app_env: appEnv });
      if (consent === false) client.optOut();
    },
  };
}
