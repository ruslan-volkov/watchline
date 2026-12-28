import type { AnalyticsClient, ConsentStore } from './analyticsCore';

export function fakeClient() {
  const sent: { event: string; props?: Record<string, unknown> }[] = [];
  const calls: unknown[][] = [];
  let superProperties: Record<string, unknown> = {};
  const client: AnalyticsClient & { optedOut: boolean } = {
    optedOut: false,
    capture: (event, props) => {
      if (!client.optedOut) sent.push({ event, props: { ...superProperties, ...props } });
    },
    screen: (name, props) => {
      if (!client.optedOut)
        sent.push({ event: `$screen ${name}`, props: { ...superProperties, ...props } });
    },
    identify: (userId, props) => {
      calls.push(['identify', userId, props]);
    },
    reset: () => {
      calls.push(['reset']);
      superProperties = {};
      client.optedOut = false;
    },
    dropQueue: () => {
      calls.push(['dropQueue']);
    },
    register: (props) => {
      calls.push(['register', props]);
      superProperties = { ...superProperties, ...props };
    },
    optIn: () => {
      calls.push(['optIn']);
      client.optedOut = false;
    },
    optOut: () => {
      calls.push(['optOut']);
      client.optedOut = true;
    },
  };
  return { client, sent, calls };
}

export function memoryConsent(
  initial: string | null = null,
): ConsentStore & { value: string | null } {
  const store = {
    value: initial,
    read: async () => store.value,
    write: async (value: string) => {
      store.value = value;
    },
  };
  return store;
}
