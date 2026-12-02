import type { SupabaseClient } from '@supabase/supabase-js';

import { supabaseDigestStore } from './store';

/** A client whose every query and rpc answers `answer`, and that records the tables it read. */
function stubClient(answer: { data: unknown; error: { message: string } | null }) {
  const tables: string[] = [];
  const query: Record<string, unknown> = {};
  for (const method of ['select', 'in', 'eq']) query[method] = () => query;
  // biome-ignore lint/suspicious/noThenProperty: a PostgREST query is awaited as a thenable.
  query.then = (resolve: (v: unknown) => unknown) => Promise.resolve(answer).then(resolve);
  const client = {
    from: (table: string) => {
      tables.push(table);
      return query;
    },
    rpc: async () => answer,
  };
  return { client: client as unknown as SupabaseClient, tables };
}

describe('supabaseDigestStore', () => {
  const failing = stubClient({ data: null, error: { message: 'timeout' } }).client;
  const store = supabaseDigestStore(failing);

  it.each([
    ['profiles', () => store.profiles()],
    ['recipients', () => store.reachable(['alice'])],
    ['watch entries', () => store.entries(['alice'])],
    ['episodes', () => store.seriesAiringOn(['veilleurs'], '2026-12-01')],
  ])('throws when reading %s fails', async (what, read) => {
    await expect(read()).rejects.toThrow(`${what}`);
  });

  it('reads Air Dates from the copy', async () => {
    const { client, tables } = stubClient({ data: [{ media_id: 'veilleurs' }], error: null });

    await expect(
      supabaseDigestStore(client).seriesAiringOn(['veilleurs', 'bureau'], '2026-12-01'),
    ).resolves.toEqual(['veilleurs']);
    expect(tables).toEqual(['episodes']);
  });
});
