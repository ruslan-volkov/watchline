import type { AnalyticsClient, ConsentStore } from './analytics';

export function fakeClient() {
  const sent: { event: string; props?: Record<string, unknown> }[] = [];
  const calls: unknown[][] = [];
  const reported: unknown[] = [];
  const client: AnalyticsClient = {
    capture: (event, props) => {
      sent.push({ event, props });
    },
    captureException: (error) => {
      reported.push(error);
    },
    identify: (userId, props) => {
      calls.push(['identify', userId, props]);
    },
    reset: () => {
      calls.push(['reset']);
    },
    register: (props) => {
      calls.push(['register', props]);
    },
  };
  return { client, sent, calls, reported };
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
