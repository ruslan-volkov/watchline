import type { AppEnv, AuthFailureReport, ErrorReportIdentity, Track } from '@watchline/client';
import { type GuardSession, isGuest } from '@watchline/domain';
import type { ScreenEvent } from './screenEvent';

export interface IdentifyProperties {
  $set_once: { first_seen_at: string };
}

export interface AnalyticsClient {
  capture(event: string, props?: Record<string, unknown>): void;
  captureException(error: unknown, properties?: Record<string, unknown>): void;
  identify(userId: string, props: IdentifyProperties): void;
  reset(): void;
  dropQueue(): void;
  register(props: Record<string, unknown>): void;
}

export interface ConsentStore {
  read(): string | null;
  write(value: 'on' | 'off'): void;
}

export interface Analytics {
  track: Track;
  screen(page: ScreenEvent): void;
  enabled(): boolean;
  answered(): boolean;
  setEnabled(next: boolean): void;
  subscribe(listener: () => void): () => void;
  setSession(session: GuardSession | null): void;
  dropQueuedUsage(): void;
  errorIdentity(): ErrorReportIdentity;
  reportError(error: unknown): void;
  reportAuthFailure(failure: AuthFailureReport): void;
}

function personFrom(session: GuardSession | null): string | null {
  if (!session || isGuest(session)) return null;
  return session.user.id;
}

type Answer = 'on' | 'off' | null;

function readConsent(store: ConsentStore): Answer {
  try {
    const stored = store.read();
    return stored === 'on' || stored === 'off' ? stored : null;
  } catch {
    return null;
  }
}

export function createAnalytics({
  start,
  consent,
  appEnv,
  reportsErrors = false,
  now = () => new Date(),
}: {
  start: () => AnalyticsClient | null;
  consent: ConsentStore;
  appEnv: AppEnv;
  reportsErrors?: boolean;
  now?: () => Date;
}): Analytics {
  let answer = readConsent(consent);
  let client: AnalyticsClient | null | undefined;
  let session: GuardSession | null = null;
  let identified: string | null = null;
  let resetOwed = false;
  const listeners = new Set<() => void>();
  const enabled = () => answer === 'on';

  const ensureClient = () => {
    if (client === undefined) client = start();
    return client;
  };

  const track: Track = (...args) => {
    if (!enabled()) return;
    const [event, props] = args as [string, Record<string, unknown> | undefined];
    ensureClient()?.capture(event, props);
  };

  const identify = () => {
    const person = personFrom(session);
    if (!enabled() || !person || person === identified) return;
    ensureClient()?.identify(person, {
      $set_once: { first_seen_at: now().toISOString() },
    });
    identified = person;
  };

  const reset = () => {
    const started = enabled() ? ensureClient() : client;
    if (!started) {
      resetOwed = true;
      return;
    }
    resetOwed = false;
    identified = null;
    started.reset();
    started.register({ app_env: appEnv });
  };

  if (reportsErrors) ensureClient();

  return {
    track,
    screen({ name, props }) {
      if (enabled()) ensureClient()?.capture('$screen', { $screen_name: name, ...props });
    },
    setSession(next) {
      session = next;
      if (!next) reset();
      identify();
    },
    dropQueuedUsage() {
      client?.dropQueue();
    },
    errorIdentity() {
      if (!session) return { kind: 'signed_out' };
      return isGuest(session)
        ? { kind: 'guest', guestId: session.user.id, sharesUsage: enabled() }
        : { kind: 'user', userId: session.user.id, sharesUsage: enabled() };
    },
    reportError(error) {
      if (reportsErrors) ensureClient()?.captureException(error);
    },
    reportAuthFailure({ error, fingerprint }) {
      if (reportsErrors)
        ensureClient()?.captureException(error, { $exception_fingerprint: fingerprint });
    },
    enabled,
    answered: () => answer !== null,
    setEnabled(next) {
      const nextAnswer = next ? 'on' : 'off';
      if (answer === nextAnswer) return;
      answer = nextAnswer;
      if (next) {
        ensureClient();
        if (resetOwed) reset();
        identify();
      }
      try {
        consent.write(nextAnswer);
      } catch {}
      for (const listener of listeners) listener();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export function loadingClient(load: () => Promise<AnalyticsClient>): AnalyticsClient {
  let loaded: AnalyticsClient | null = null;
  let pending: ((client: AnalyticsClient) => void)[] | null = [];
  const run = (call: (client: AnalyticsClient) => void) => {
    if (loaded) call(loaded);
    else pending?.push(call);
  };
  load().then(
    (client) => {
      loaded = client;
      for (const call of pending ?? []) call(client);
      pending = null;
    },
    (error: unknown) => {
      pending = null;
      console.warn('[analytics failed to load]', error);
    },
  );
  return {
    capture: (event, props) => run((client) => client.capture(event, props)),
    captureException: (error, properties) =>
      run((client) => client.captureException(error, properties)),
    identify: (userId, props) => run((client) => client.identify(userId, props)),
    reset: () => run((client) => client.reset()),
    dropQueue: () => run((client) => client.dropQueue()),
    register: (props) => run((client) => client.register(props)),
  };
}
