import type { FakeSession } from './auth/fakeSession';
import { type Client, createClient } from './createClient';
import { memoryStorage } from './fakeSupabase';

const sessionKey = 'sb-127-auth-token';

export function fakeClient(session: FakeSession | null = null): Client {
  return createClient({
    storage: memoryStorage(session ? { [sessionKey]: JSON.stringify(session) } : {}),
    url: 'http://127.0.0.1:54321',
    anonKey: 'anon-key',
  });
}

export function newClientInEachTest(): (session?: FakeSession | null) => Client {
  const clients: Client[] = [];
  const realFetch = global.fetch;

  afterEach(() => {
    for (const client of clients.splice(0)) client.auth.stopAutoRefresh();
    global.fetch = realFetch;
  });

  return (session) => {
    const client = fakeClient(session);
    clients.push(client);
    return client;
  };
}

export function clientForEachTest(): () => Client {
  const newClient = newClientInEachTest();
  let client: Client;

  beforeEach(() => {
    client = newClient();
  });

  return () => client;
}
