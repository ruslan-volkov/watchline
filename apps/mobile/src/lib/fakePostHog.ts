import type PostHog from 'posthog-react-native';

export function fakeNativePlugin() {
  return {
    setup: jest.fn(() => Promise.resolve()),
    setOptOut: jest.fn(() => Promise.resolve()),
    isEnabled: jest.fn(() => Promise.resolve(false)),
    reset: jest.fn(() => Promise.resolve()),
    identify: jest.fn(() => Promise.resolve()),
    captureFatalException: jest.fn(() => Promise.resolve()),
    markFatalExceptionHandled: jest.fn(() => Promise.resolve()),
  };
}

export function memoryStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
  };
}

export const postHogAccepts = jest.fn(async () => new Response('{}', { status: 200 }));

const started: PostHog[] = [];

export function shutDownAfterTheTest<Client extends PostHog>(client: Client): Client {
  started.push(client);
  return client;
}

export async function settled() {
  await Promise.all(started.map((client) => client.ready()));
  await new Promise((resolve) => setTimeout(resolve, 0));
}

export async function shutDownStartedClients() {
  await Promise.all(started.splice(0).map((client) => client.shutdown(0)));
}
