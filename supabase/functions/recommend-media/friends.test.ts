import { adminFailing, adminReading } from '../_shared/fakeAdmin';
import { READ_PAGE_SIZE } from '../_shared/pages';
import { acceptedFriendIds } from './friends';

const friendship = (id: string, requester: string, addressee: string) => ({
  id,
  user_id: requester,
  friend_id: addressee,
});

describe('acceptedFriendIds', () => {
  it("reads the caller's Accepted Friends on either side of the Friendship", async () => {
    const { admin, reads } = adminReading([
      friendship('f1', 'alice', 'bob'),
      friendship('f2', 'carol', 'alice'),
    ]);

    await expect(acceptedFriendIds(admin, 'alice')).resolves.toEqual(new Set(['bob', 'carol']));
    expect(reads()).toEqual([
      {
        path: '/rest/v1/friendships',
        query: {
          select: 'user_id,friend_id',
          status: 'eq.accepted',
          or: '(user_id.eq.alice,friend_id.eq.alice)',
          order: 'id.asc',
          offset: '0',
          limit: `${READ_PAGE_SIZE}`,
        },
      },
    ]);
  });

  it('keeps a Friend past the first max_rows, reading in pages', async () => {
    const rows = Array.from({ length: 1001 }, (_, i) =>
      friendship(`f${String(i).padStart(4, '0')}`, 'alice', `friend-${i}`),
    );
    const { admin, reads } = adminReading(rows);

    const friends = await acceptedFriendIds(admin, 'alice');

    expect(friends.size).toBe(1001);
    expect(friends.has('friend-1000')).toBe(true);
    expect(reads().map(({ query }) => [Number(query.offset), Number(query.limit)])).toEqual([
      [0, 500],
      [500, 500],
      [1000, 500],
    ]);
  });

  it('fails when the Friends cannot be read, so nobody can be sent to', async () => {
    await expect(acceptedFriendIds(adminFailing('timeout'), 'alice')).rejects.toMatchObject({
      message: 'timeout',
    });
  });
});
