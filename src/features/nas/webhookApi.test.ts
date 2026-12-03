import { type Client, createClient } from '@/lib/createClient';
import { memoryStorage, replyWith } from '@/lib/fakeSupabase';
import { fetchNasWebhookUrl } from './webhookApi';

const realFetch = global.fetch;
let client: Client | undefined;

afterEach(() => {
  client?.auth.stopAutoRefresh();
  global.fetch = realFetch;
});

function newClient(): Client {
  client = createClient({
    storage: memoryStorage(),
    url: 'https://project.example',
    anonKey: 'anon-key',
  });
  return client;
}

describe('fetchNasWebhookUrl', () => {
  it('reads the token through the given client and builds the address on the given project', async () => {
    replyWith({ token: 'f3c1a2' });

    const address = await fetchNasWebhookUrl(newClient(), 'https://project.example', 'u1');

    expect(address).toBe('https://project.example/functions/v1/nas-download-complete?token=f3c1a2');
  });

  it('is null when the user has no token', async () => {
    replyWith(null);

    expect(await fetchNasWebhookUrl(newClient(), 'https://project.example', 'u1')).toBeNull();
  });
});
