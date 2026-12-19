import type { AnalyticsClient, ConsentStore } from './analytics';

export function fakeClient() {
  const sent: { event: string; props?: Record<string, unknown> }[] = [];
  const calls: unknown[][] = [];
  const client: AnalyticsClient & { optedOut: boolean } = {
    optedOut: false,
    capture: (event, props) => {
      if (!client.optedOut) sent.push({ event, props });
    },
    identify: (userId, props) => {
      calls.push(['identify', userId, props]);
    },
    reset: () => {
      calls.push(['reset']);
      client.optedOut = false;
    },
    register: (props) => {
      calls.push(['register', props]);
    },
    opt_out_capturing: () => {
      calls.push(['opt_out_capturing']);
      client.optedOut = true;
    },
    opt_in_capturing: () => {
      calls.push(['opt_in_capturing']);
      client.optedOut = false;
    },
  };
  return { client, sent, calls };
}

export function memoryConsent(
  initial: string | null = null,
): ConsentStore & { value: string | null } {
  const store = {
    value: initial,
    read: () => store.value,
    write: (value: string) => {
      store.value = value;
    },
  };
  return store;
}
