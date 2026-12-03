import type { SessionStorage } from './createClient';

/** Session storage held in memory, optionally seeded with stored items. */
export function memoryStorage(seed: Record<string, string> = {}): SessionStorage {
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

/**
 * Stands in for `fetch` against Supabase: every request is answered with `body` as JSON.
 * Returns the mock, so a test can read the requests it got.
 */
export function replyWith(body: unknown): jest.Mock {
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
