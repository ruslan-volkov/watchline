import { fetchEntries } from '@/features/watch/api';
import { type Client, createClient, type SessionStorage } from './createClient';

const url = 'http://127.0.0.1:54321';
const anonKey = 'anon-key';

/** The key supabase-js stored the session under before the factory, for this URL. */
const sessionKey = 'sb-127-auth-token';

function memoryStorage(seed: Record<string, string> = {}): SessionStorage {
  const items = new Map(Object.entries(seed));
  return {
    getItem: async (key) => items.get(key) ?? null,
    setItem: async (key, value) => {
      items.set(key, value);
    },
    removeItem: async (key) => {
      items.delete(key);
    },
  };
}

function storedSession(accessToken: string) {
  const expiresAt = Math.floor(Date.now() / 1000) + 3600;
  return JSON.stringify({
    access_token: accessToken,
    refresh_token: 'refresh',
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: expiresAt,
    user: { id: 'u1', aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '' },
  });
}

function replyWith(body: unknown) {
  const fetchMock = jest.fn().mockImplementation(
    async () =>
      new Response(JSON.stringify(body), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
  );
  global.fetch = fetchMock as unknown as typeof fetch;
  return fetchMock;
}

const media = { id: 'm1', title: 'Severance', media_type: 'tv' };
const row = {
  id: 'e1',
  user_id: 'u1',
  media_id: 'm1',
  media,
  watch_entry_notes: { notes: 'Bien' },
};

let client: Client | undefined;
const realFetch = global.fetch;

afterEach(() => {
  client?.auth.stopAutoRefresh();
  global.fetch = realFetch;
});

describe('createClient', () => {
  it('builds a client the api functions read through', async () => {
    const fetchMock = replyWith([row]);
    client = createClient({ storage: memoryStorage(), url, anonKey });

    const entries = await fetchEntries(client, 'u1');

    expect(entries).toEqual([{ id: 'e1', user_id: 'u1', media_id: 'm1', media, notes: 'Bien' }]);
    const [requested, init] = fetchMock.mock.calls[0];
    expect(String(requested)).toMatch(/^http:\/\/127\.0\.0\.1:54321\/rest\/v1\/watch_entries\?/);
    expect(String(requested)).toContain('user_id=eq.u1');
    expect(new Headers(init.headers).get('apikey')).toBe(anonKey);
  });

  it('keeps the session the app stored before the factory', async () => {
    const fetchMock = replyWith([]);
    client = createClient({
      storage: memoryStorage({ [sessionKey]: storedSession('stored-token') }),
      url,
      anonKey,
    });

    await fetchEntries(client, 'u1');

    const [, init] = fetchMock.mock.calls.at(-1);
    expect(new Headers(init.headers).get('Authorization')).toBe('Bearer stored-token');
  });
});
