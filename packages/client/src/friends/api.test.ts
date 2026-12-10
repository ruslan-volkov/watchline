import { fetchFriendships, notifySentFriendRequest, sendFriendRequest } from './api';
import { createClient } from '../createClient';
import { answerWith, memoryStorage, readRows } from '../fakeSupabase';

const client = () =>
  createClient({ url: 'http://127.0.0.1:54321', anonKey: 'anon-key', storage: memoryStorage() });

describe('sendFriendRequest', () => {
  it('sends through send_friend_request, naming the friend', async () => {
    const requests = answerWith(() => ({
      body: [{ outcome: 'sent', friendship_id: 'f-1' }],
    }));
    await sendFriendRequest(client(), 'bob');
    expect(requests).toEqual([
      expect.objectContaining({
        method: 'POST',
        path: expect.stringMatching(/^\/rest\/v1\/rpc\/send_friend_request/),
        body: { p_friend_id: 'bob' },
      }),
    ]);
  });

  it.each(['sent', 'accepted'] as const)('says the request was %s', async (outcome) => {
    answerWith(() => ({ body: [{ outcome, friendship_id: 'f-1' }] }));
    expect(await sendFriendRequest(client(), 'bob')).toEqual({ outcome, friendshipId: 'f-1' });
  });

  it('throws when the database refuses the request', async () => {
    answerWith(() => ({
      status: 409,
      body: { code: '23505', message: 'duplicate key value violates unique constraint' },
    }));
    await expect(sendFriendRequest(client(), 'bob')).rejects.toMatchObject({ code: '23505' });
  });
});

describe('notifySentFriendRequest', () => {
  it('tells the recipient a Friend Request is waiting when it was sent', async () => {
    const requests = answerWith(() => ({ body: {} }));
    await notifySentFriendRequest(client(), { outcome: 'sent', friendshipId: 'f-1' }, 'bob');
    expect(requests).toEqual([
      expect.objectContaining({
        path: '/functions/v1/notify-friend-request',
        body: { addresseeId: 'bob' },
      }),
    ]);
  });

  it('tells the sender their Friend Request was Accepted when sending accepted it', async () => {
    const requests = answerWith(() => ({ body: {} }));
    await notifySentFriendRequest(client(), { outcome: 'accepted', friendshipId: 'f-1' }, 'bob');
    expect(requests).toEqual([
      expect.objectContaining({
        path: '/functions/v1/notify-friend-accepted',
        body: { friendshipId: 'f-1' },
      }),
    ]);
  });
});

/** A Friendship of u1 as PostgREST returns it, with both profiles, made at `createdAt`. */
function friendshipRow(id: string, createdAt: string) {
  return {
    id,
    user_id: 'u1',
    friend_id: `friend-of-${id}`,
    status: 'accepted',
    created_at: createdAt,
    requester: { id: 'u1', username: 'alice', avatar_url: null, activity_visible: true },
    addressee: { id: `friend-of-${id}`, username: 'bob', avatar_url: null, activity_visible: true },
  };
}

describe('fetchFriendships', () => {
  it('reads every Friend and Friend Request over several pages, oldest first, once each', async () => {
    const rows = [
      friendshipRow('f1', '2026-03-01T00:00:00Z'),
      friendshipRow('f2', '2026-01-01T00:00:00Z'),
      friendshipRow('f3', '2026-02-01T00:00:00Z'),
      // Made in the same instant as f2: the id decides between them.
      friendshipRow('f0', '2026-01-01T00:00:00Z'),
      friendshipRow('f4', '2026-04-01T00:00:00Z'),
    ];
    const requests = answerWith(({ path }) => ({ body: readRows(rows, path) }));

    const friendships = await fetchFriendships(client(), 2);

    expect(friendships.map((f) => f.id)).toEqual(['f0', 'f2', 'f3', 'f1', 'f4']);
    expect(friendships[0]).toMatchObject({ requester: { username: 'alice' } });
    expect(requests).toHaveLength(3);
  });

  it('returns none for a user with no Friends', async () => {
    answerWith(({ path }) => ({ body: readRows([], path) }));

    await expect(fetchFriendships(client())).resolves.toEqual([]);
  });

  it('throws when a page fails', async () => {
    answerWith(() => ({ status: 500, body: { message: 'boom', code: 'XX000' } }));

    await expect(fetchFriendships(client())).rejects.toMatchObject({ message: 'boom' });
  });
});
