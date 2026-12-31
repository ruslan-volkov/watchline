import { blockUser, fetchBlockedUsers, unblockUser } from './blocks';
import { createClient } from '@watchline/client';
import { answerWith, memoryStorage, readRows } from '../fakeSupabase';

const client = () =>
  createClient({ url: 'http://127.0.0.1:54321', anonKey: 'anon-key', storage: memoryStorage() });

describe('blockUser', () => {
  it('records the caller blocking the other User', async () => {
    const requests = answerWith(() => ({ status: 201, body: null }));
    await blockUser(client(), 'alice', 'bob');
    expect(requests).toEqual([
      expect.objectContaining({
        method: 'POST',
        path: '/rest/v1/blocks',
        body: { blocker_id: 'alice', blocked_id: 'bob' },
      }),
    ]);
  });

  it('throws when the database refuses the block', async () => {
    answerWith(() => ({ status: 403, body: { code: '42501', message: 'row-level security' } }));
    await expect(blockUser(client(), 'alice', 'guest')).rejects.toMatchObject({ code: '42501' });
  });
});

describe('unblockUser', () => {
  it('deletes only the caller’s own block on the other User', async () => {
    const requests = answerWith(() => ({ status: 204 }));
    await unblockUser(client(), 'alice', 'bob');
    expect(requests).toEqual([
      expect.objectContaining({
        method: 'DELETE',
        path: '/rest/v1/blocks?blocker_id=eq.alice&blocked_id=eq.bob',
      }),
    ]);
  });

  it('throws when the delete fails', async () => {
    answerWith(() => ({ status: 500, body: { message: 'boom', code: 'XX000' } }));
    await expect(unblockUser(client(), 'alice', 'bob')).rejects.toMatchObject({ message: 'boom' });
  });
});

function blockRow(blockedId: string, blockedAt: string) {
  return { id: blockedId, username: `user-${blockedId}`, avatar_url: null, blocked_at: blockedAt };
}

describe('fetchBlockedUsers', () => {
  it('reads every blocked User over several pages, the latest block first', async () => {
    const rows = [
      blockRow('b1', '2026-01-01T00:00:00Z'),
      blockRow('b2', '2026-03-01T00:00:00Z'),
      blockRow('b3', '2026-02-01T00:00:00Z'),
    ];
    const requests = answerWith(({ path }) => ({ body: readRows(rows, path) }));

    const blocked = await fetchBlockedUsers(client(), 2);

    expect(blocked).toEqual([
      { id: 'b2', username: 'user-b2', avatar_url: null },
      { id: 'b3', username: 'user-b3', avatar_url: null },
      { id: 'b1', username: 'user-b1', avatar_url: null },
    ]);
    expect(requests).toHaveLength(2);
  });

  it('reads them through blocked_profiles, not the profiles table', async () => {
    const requests = answerWith(({ path }) => ({ body: readRows([], path) }));
    await fetchBlockedUsers(client());
    expect(requests[0]?.path).toMatch(/^\/rest\/v1\/rpc\/blocked_profiles/);
  });

  it('returns none when the User has blocked nobody', async () => {
    answerWith(({ path }) => ({ body: readRows([], path) }));
    await expect(fetchBlockedUsers(client())).resolves.toEqual([]);
  });

  it('throws when a page fails', async () => {
    answerWith(() => ({ status: 500, body: { message: 'boom', code: 'XX000' } }));
    await expect(fetchBlockedUsers(client())).rejects.toMatchObject({ message: 'boom' });
  });
});
