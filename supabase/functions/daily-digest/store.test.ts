import type { SupabaseClient } from '@supabase/supabase-js';

import { READ_PAGE_SIZE } from '../_shared/pages';
import { supabaseDigestStore } from './store';

interface Call {
  fn: string;
  args: unknown;
  order: string[];
  range?: [number, number];
}

function stubClient(rows: unknown[], error: { message: string } | null = null, maxRows = 1000) {
  const calls: Call[] = [];
  const client = {
    rpc(fn: string, args: unknown) {
      const call: Call = { fn, args, order: [] };
      calls.push(call);
      const query = {
        order(column: string) {
          call.order.push(column);
          return query;
        },
        range(from: number, to: number) {
          call.range = [from, to];
          return query;
        },
        // biome-ignore lint/suspicious/noThenProperty: a stand-in for supabase-js's thenable query.
        then(resolve: (answer: unknown) => void) {
          const [from, to] = call.range ?? [0, rows.length - 1];
          const data = rows.slice(from, Math.min(to + 1, from + maxRows));
          resolve(error ? { data: null, error } : { data, error: null });
        },
      };
      return query;
    },
  };
  return { client: client as unknown as SupabaseClient, calls };
}

describe('supabaseDigestStore', () => {
  const store = supabaseDigestStore(stubClient([], { message: 'timeout' }).client);

  it.each([
    ['due users', () => store.dueUsers(null, 200)],
    ['digest items', () => store.items(['alice'])],
  ])('throws when reading %s fails', async (what, read) => {
    await expect(read()).rejects.toThrow(`${what}`);
  });

  it('reads one page of due users from digest_due_users', async () => {
    const { client, calls } = stubClient([{ user_id: 'alice' }]);

    await expect(supabaseDigestStore(client).dueUsers('aaron', 200)).resolves.toEqual(['alice']);
    expect(calls).toEqual([
      { fn: 'digest_due_users', args: { after: 'aaron', page_size: 200 }, order: [] },
    ]);
  });

  it("reads a page of users' titles of today from digest_items in one call, by user, in each Language", async () => {
    const { client, calls } = stubClient([
      {
        user_id: 'alice',
        kind: 'episode',
        title: 'Les Veilleurs',
        title_en: 'The Watchers',
        episode_title: 'Minuit',
        episode_title_en: 'Midnight',
        media_id: 'veilleurs',
      },
      {
        user_id: 'alice',
        kind: 'release',
        title: 'Comète',
        title_en: 'Comet',
        media_id: 'comete',
      },
      { user_id: 'bob', kind: 'premiere', title: 'Bureau 14', title_en: null, media_id: 'bureau' },
    ]);

    await expect(supabaseDigestStore(client).items(['alice', 'bob', 'carol'])).resolves.toEqual({
      alice: [
        { kind: 'episode', title: 'Les Veilleurs', title_en: 'The Watchers' },
        { kind: 'release', title: 'Comète', title_en: 'Comet' },
      ],
      bob: [{ kind: 'premiere', title: 'Bureau 14', title_en: null }],
    });
    expect(calls).toEqual([
      {
        fn: 'digest_items',
        args: { p_users: ['alice', 'bob', 'carol'] },
        order: ['user_id', 'title', 'entry_id'],
        range: [0, READ_PAGE_SIZE - 1],
      },
    ]);
  });

  it('reads a page with more titles than the Data API answers at once, a range at a time', async () => {
    const rows = Array.from({ length: 1200 }, (_, i) => ({
      user_id: `user-${String(Math.floor(i / 6)).padStart(3, '0')}`,
      kind: 'release',
      title: `Film ${i}`,
    }));
    const { client, calls } = stubClient(rows);

    const items = await supabaseDigestStore(client).items(['user-000']);

    expect(Object.values(items).flat()).toHaveLength(1200);
    expect(calls.map((c) => c.range)).toEqual([
      [0, READ_PAGE_SIZE - 1],
      [READ_PAGE_SIZE, 2 * READ_PAGE_SIZE - 1],
      [2 * READ_PAGE_SIZE, 3 * READ_PAGE_SIZE - 1],
    ]);
  });
});
