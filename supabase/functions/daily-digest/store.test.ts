import type { SupabaseClient } from '@supabase/supabase-js';

import { supabaseDigestStore } from './store';

/** A client whose every query and rpc answers `answer`, and that records the tables and functions it read. */
function stubClient(answer: { data: unknown; error: { message: string } | null }) {
  const tables: string[] = [];
  const rpcs: unknown[][] = [];
  const query: Record<string, unknown> = {};
  for (const method of ['select', 'in', 'eq']) query[method] = () => query;
  // biome-ignore lint/suspicious/noThenProperty: a PostgREST query is awaited as a thenable.
  query.then = (resolve: (v: unknown) => unknown) => Promise.resolve(answer).then(resolve);
  const client = {
    from: (table: string) => {
      tables.push(table);
      return query;
    },
    rpc: async (fn: string, args: unknown) => {
      rpcs.push([fn, args]);
      return answer;
    },
  };
  return { client: client as unknown as SupabaseClient, tables, rpcs };
}

describe('supabaseDigestStore', () => {
  const failing = stubClient({ data: null, error: { message: 'timeout' } }).client;
  const store = supabaseDigestStore(failing);

  it.each([
    ['due users', () => store.dueUsers(null, 200)],
    ['watch entries', () => store.entries('alice')],
    ['episodes', () => store.seriesAiringOn(['veilleurs'], '2026-12-01')],
  ])('throws when reading %s fails', async (what, read) => {
    await expect(read()).rejects.toThrow(`${what}`);
  });

  it('reads one page of due users from digest_due_users', async () => {
    const { client, rpcs } = stubClient({ data: [{ user_id: 'alice' }], error: null });

    await expect(supabaseDigestStore(client).dueUsers('aaron', 200)).resolves.toEqual(['alice']);
    expect(rpcs).toEqual([['digest_due_users', { after: 'aaron', page_size: 200 }]]);
  });

  it('reads Air Dates from the copy', async () => {
    const { client, tables } = stubClient({ data: [{ media_id: 'veilleurs' }], error: null });

    await expect(
      supabaseDigestStore(client).seriesAiringOn(['veilleurs', 'bureau'], '2026-12-01'),
    ).resolves.toEqual(['veilleurs']);
    expect(tables).toEqual(['episodes']);
  });
});
