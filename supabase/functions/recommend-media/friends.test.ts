import type { SupabaseClient } from '@supabase/supabase-js';

import { READ_PAGE_SIZE } from '../_shared/pages';
import { acceptedFriendIds } from './friends';

interface Read {
  table: string;
  filters: string[];
  order: string[];
  range?: [number, number];
}

/** An Accepted Friendship row between `a` and `b`, `a` having sent the Friend Request. */
const friendship = (id: string, a: string, b: string) => ({ id, user_id: a, friend_id: b });

/**
 * A client whose every read answers `rows` (sorted and filtered by the caller), or
 * `error`, at most `maxRows` per request as the Data API does; records each read.
 */
function stubClient(rows: unknown[], error: { message: string } | null = null, maxRows = 1000) {
  const reads: Read[] = [];
  const client = {
    from(table: string) {
      const read: Read = { table, filters: [], order: [] };
      reads.push(read);
      const query = {
        select: () => query,
        eq(column: string, value: string) {
          read.filters.push(`${column}=${value}`);
          return query;
        },
        or(filter: string) {
          read.filters.push(`or(${filter})`);
          return query;
        },
        order(column: string) {
          read.order.push(column);
          return query;
        },
        range(from: number, to: number) {
          read.range = [from, to];
          return query;
        },
        // biome-ignore lint/suspicious/noThenProperty: a stand-in for supabase-js's thenable query.
        then(resolve: (answer: unknown) => void) {
          const [from, to] = read.range ?? [0, rows.length - 1];
          const data = rows.slice(from, Math.min(to + 1, from + maxRows));
          resolve(error ? { data: null, error } : { data, error: null });
        },
      };
      return query;
    },
  };
  return { client: client as unknown as SupabaseClient, reads };
}

describe('acceptedFriendIds', () => {
  it("reads the caller's Accepted Friends on either side of the Friendship", async () => {
    const { client, reads } = stubClient([
      friendship('f1', 'alice', 'bob'),
      friendship('f2', 'carol', 'alice'),
    ]);

    await expect(acceptedFriendIds(client, 'alice')).resolves.toEqual(new Set(['bob', 'carol']));
    expect(reads).toEqual([
      {
        table: 'friendships',
        filters: ['status=accepted', 'or(user_id.eq.alice,friend_id.eq.alice)'],
        order: ['id'],
        range: [0, READ_PAGE_SIZE - 1],
      },
    ]);
  });

  it('keeps a Friend past the first max_rows, reading in pages', async () => {
    const rows = Array.from({ length: 1001 }, (_, i) =>
      friendship(`f${String(i).padStart(4, '0')}`, 'alice', `friend-${i}`),
    );
    const { client, reads } = stubClient(rows);

    const friends = await acceptedFriendIds(client, 'alice');

    expect(friends.size).toBe(1001);
    expect(friends.has('friend-1000')).toBe(true);
    expect(reads.map((r) => r.range)).toEqual([
      [0, 499],
      [500, 999],
      [1000, 1499],
    ]);
  });

  it('has no Friends when they cannot be read, so nobody can be sent to', async () => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});
    const { client } = stubClient([], { message: 'timeout' });

    await expect(acceptedFriendIds(client, 'alice')).resolves.toEqual(new Set());
    expect(log).toHaveBeenCalledWith('recommend-media: could not read the friends', {
      message: 'timeout',
    });
    log.mockRestore();
  });
});
