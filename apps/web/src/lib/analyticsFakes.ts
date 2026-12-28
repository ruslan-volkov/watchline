import type { AnalyticsClient, ConsentStore } from './analytics';

export function fakeClient() {
  const sent: { event: string; props?: Record<string, unknown> }[] = [];
  const calls: unknown[][] = [];
  const reported: unknown[] = [];
  const reportedWith: (Record<string, unknown> | undefined)[] = [];
  const client: AnalyticsClient = {
    capture: (event, props) => {
      sent.push({ event, props });
    },
    captureException: (error, properties) => {
      reported.push(error);
      reportedWith.push(properties);
    },
    identify: (userId, props) => {
      calls.push(['identify', userId, props]);
    },
    reset: () => {
      calls.push(['reset']);
    },
    dropQueue: () => {
      calls.push(['dropQueue']);
    },
    register: (props) => {
      calls.push(['register', props]);
    },
  };
  return { client, sent, calls, reported, reportedWith };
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

export const unreadable: ConsentStore = {
  read: () => {
    throw new Error('localStorage is blocked');
  },
  write: () => {
    throw new Error('localStorage is blocked');
  },
};
