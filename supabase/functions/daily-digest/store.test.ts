import type { SupabaseClient } from '@supabase/supabase-js';

import { supabaseDigestStore } from './store';

/** A client whose every rpc answers `answer`, and that records the functions it called. */
function stubClient(answer: { data: unknown; error: { message: string } | null }) {
  const rpcs: unknown[][] = [];
  const client = {
    rpc: async (fn: string, args: unknown) => {
      rpcs.push([fn, args]);
      return answer;
    },
  };
  return { client: client as unknown as SupabaseClient, rpcs };
}

describe('supabaseDigestStore', () => {
  const failing = stubClient({ data: null, error: { message: 'timeout' } }).client;
  const store = supabaseDigestStore(failing);

  it.each([
    ['due users', () => store.dueUsers(null, 200)],
    ['digest items', () => store.items('alice')],
  ])('throws when reading %s fails', async (what, read) => {
    await expect(read()).rejects.toThrow(`${what}`);
  });

  it('reads one page of due users from digest_due_users', async () => {
    const { client, rpcs } = stubClient({ data: [{ user_id: 'alice' }], error: null });

    await expect(supabaseDigestStore(client).dueUsers('aaron', 200)).resolves.toEqual(['alice']);
    expect(rpcs).toEqual([['digest_due_users', { after: 'aaron', page_size: 200 }]]);
  });

  it("reads a user's titles of today from digest_items", async () => {
    const { client, rpcs } = stubClient({
      data: [
        { kind: 'episode', title: 'Les Veilleurs', media_id: 'veilleurs' },
        { kind: 'release', title: 'Comète', media_id: 'comete' },
      ],
      error: null,
    });

    await expect(supabaseDigestStore(client).items('alice')).resolves.toEqual([
      { kind: 'episode', title: 'Les Veilleurs' },
      { kind: 'release', title: 'Comète' },
    ]);
    expect(rpcs).toEqual([['digest_items', { p_user: 'alice' }]]);
  });
});
