import { fakeFetch, jsonReply } from '../../../supabase/functions/_shared/fakeFetch';
import type { SessionStorage } from './createClient';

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

export function replyWith(body: unknown): jest.Mock {
  const fetchMock = jest.fn(fakeFetch(() => jsonReply(body)).fetch);
  global.fetch = fetchMock;
  return fetchMock;
}

export interface SupabaseRequest {
  method: string;
  path: string;
  body?: unknown;
}

export interface SupabaseReply {
  status?: number;
  body?: unknown;
}

export function answerWith(
  handler: (request: SupabaseRequest) => SupabaseReply,
): SupabaseRequest[] {
  const requests: SupabaseRequest[] = [];
  const { fetch } = fakeFetch(({ method, url, body }) => {
    const request = { method, path: url.pathname + url.search, body };
    requests.push(request);
    const reply = handler(request);
    return jsonReply(reply.body, { status: reply.status });
  });
  global.fetch = jest.fn(fetch);
  return requests;
}

/**
 * What PostgREST answers a read of `rows` at `path` (as a SupabaseRequest records it) with:
 * the rows sorted by its `order` and cut to its `offset` and `limit`, as `.order()` and
 * `.range()` ask. Filters such as `user_id=eq.u1` are not applied: pass only the rows they
 * would keep.
 */
export function readRows<T extends Record<string, unknown>>(rows: T[], path: string): T[] {
  const query = new URL(path, 'http://fake').searchParams;
  const sorted = [...rows];
  const order = query.get('order');
  if (order) {
    const keys = order.split(',').map((term) => {
      const [column, direction] = term.split('.');
      return { column, sign: direction === 'desc' ? -1 : 1 };
    });
    sorted.sort((a, b) => {
      for (const { column, sign } of keys) {
        const [x, y] = [String(a[column]), String(b[column])];
        if (x !== y) return x < y ? -sign : sign;
      }
      return 0;
    });
  }
  const offset = Number(query.get('offset') ?? 0);
  const limit = query.has('limit') ? Number(query.get('limit')) : sorted.length;
  return sorted.slice(offset, offset + limit);
}
