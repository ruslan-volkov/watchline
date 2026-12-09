import { notifySentFriendRequest, sendFriendRequest } from './api';
import { createClient } from '../createClient';
import { answerWith, memoryStorage } from '../fakeSupabase';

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
