import { type Client, createClient } from './createClient';
import { memoryStorage } from './fakeSupabase';

export function clientForEachTest(): () => Client {
  let client: Client;
  const realFetch = global.fetch;

  beforeEach(() => {
    client = createClient({
      storage: memoryStorage(),
      url: 'http://127.0.0.1:54321',
      anonKey: 'anon-key',
    });
  });

  afterEach(() => {
    client.auth.stopAutoRefresh();
    global.fetch = realFetch;
  });

  return () => client;
}
