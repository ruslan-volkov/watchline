import { type Client, createClient } from '@/lib/createClient';
import { fetchNasWebhookUrl } from './webhookApi';

const realFetch = global.fetch;
let client: Client | undefined;

afterEach(() => {
  client?.auth.stopAutoRefresh();
  global.fetch = realFetch;
});

function replyWith(body: unknown) {
  global.fetch = jest.fn(
    async () =>
      new Response(JSON.stringify(body), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
  ) as unknown as typeof fetch;
}

const memoryStorage = {
  getItem: async () => null,
  setItem: async () => {},
  removeItem: async () => {},
};

describe('fetchNasWebhookUrl', () => {
  it('reads the token through the given client and builds the address on the given project', async () => {
    replyWith({ token: 'f3c1a2' });
    client = createClient({ storage: memoryStorage, url: 'http://127.0.0.1:54321', anonKey: 'k' });

    const address = await fetchNasWebhookUrl(client, 'https://nas.example', 'u1');

    expect(address).toBe('https://nas.example/functions/v1/nas-download-complete?token=f3c1a2');
  });

  it('is null when the user has no token', async () => {
    replyWith(null);
    client = createClient({ storage: memoryStorage, url: 'http://127.0.0.1:54321', anonKey: 'k' });

    expect(await fetchNasWebhookUrl(client, 'https://nas.example', 'u1')).toBeNull();
  });
});
