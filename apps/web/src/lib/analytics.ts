import type { Track } from '@watchline/client';
import { type GuardSession, isGuest } from '@watchline/domain';

export interface IdentifyProperties {
  username?: string;
  $set_once: { first_seen_at: string };
}

export interface AnalyticsClient {
  capture(event: string, props?: Record<string, unknown>): void;
  identify(userId: string, props: IdentifyProperties): void;
  reset(): void;
  register(props: Record<string, unknown>): void;
  opt_out_capturing(): void;
  opt_in_capturing(): void;
}

export interface ConsentStore {
  read(): string | null;
  write(value: 'on' | 'off'): void;
}

export interface Analytics {
  track: Track;
  enabled(): boolean;
  setEnabled(next: boolean): void;
  subscribe(listener: () => void): () => void;
  setSession(session: GuardSession | null, username: string | null): void;
}

interface Person {
  id: string;
  username: string | null;
}

function personFrom(session: GuardSession | null, username: string | null): Person | null {
  if (!session || isGuest(session)) return null;
  return { id: session.user.id, username };
}

const samePerson = (a: Person | null, b: Person | null) =>
  a?.id === b?.id && a?.username === b?.username;

function readConsent(store: ConsentStore): boolean {
  try {
    return store.read() !== 'off';
  } catch {
    return true;
  }
}

export function createAnalytics({
  start,
  consent,
  appEnv,
  now = () => new Date(),
}: {
  start: () => AnalyticsClient | null;
  consent: ConsentStore;
  appEnv: string;
  now?: () => Date;
}): Analytics {
  let enabled = readConsent(consent);
  let client: AnalyticsClient | null | undefined;
  let person: Person | null = null;
  let identified: Person | null = null;
  let hadSession = false;
  let resetOwed = false;
  const listeners = new Set<() => void>();

  const ensureClient = () => {
    if (client === undefined) client = start();
    return client;
  };

  const track: Track = (...args) => {
    if (!enabled) return;
    const [event, props] = args as [string, Record<string, unknown> | undefined];
    ensureClient()?.capture(event, props);
  };

  const identify = () => {
    if (!enabled || !person || samePerson(person, identified)) return;
    ensureClient()?.identify(person.id, {
      ...(person.username ? { username: person.username } : {}),
      $set_once: { first_seen_at: now().toISOString() },
    });
    identified = person;
  };

  const reset = () => {
    const started = enabled ? ensureClient() : client;
    if (!started) {
      resetOwed = true;
      return;
    }
    resetOwed = false;
    identified = null;
    started.reset();
    started.register({ app_env: appEnv });
    if (!enabled) started.opt_out_capturing();
  };

  return {
    track,
    setSession(session, username) {
      person = personFrom(session, username);
      if (hadSession && !session) reset();
      hadSession = session !== null;
      identify();
    },
    enabled: () => enabled,
    setEnabled(next) {
      if (next === enabled) return;
      enabled = next;
      if (next) {
        ensureClient()?.opt_in_capturing();
        if (resetOwed) reset();
        identify();
      } else client?.opt_out_capturing();
      try {
        consent.write(next ? 'on' : 'off');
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
    identify: (userId, props) => run((client) => client.identify(userId, props)),
    reset: () => run((client) => client.reset()),
    register: (props) => run((client) => client.register(props)),
    opt_out_capturing: () => run((client) => client.opt_out_capturing()),
    opt_in_capturing: () => run((client) => client.opt_in_capturing()),
  };
}
