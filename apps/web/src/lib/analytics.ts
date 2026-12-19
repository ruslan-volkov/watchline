import type { Track } from '@watchline/client';

export interface AnalyticsClient {
  capture(event: string, props?: Record<string, unknown>): void;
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
}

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
}: {
  start: () => AnalyticsClient | null;
  consent: ConsentStore;
}): Analytics {
  let enabled = readConsent(consent);
  let client: AnalyticsClient | null | undefined;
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

  return {
    track,
    enabled: () => enabled,
    setEnabled(next) {
      if (next === enabled) return;
      enabled = next;
      if (next) ensureClient()?.opt_in_capturing();
      else client?.opt_out_capturing();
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
    opt_out_capturing: () => run((client) => client.opt_out_capturing()),
    opt_in_capturing: () => run((client) => client.opt_in_capturing()),
  };
}
