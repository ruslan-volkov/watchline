import { adminFailing, adminReading } from './fakeAdmin';
import { fakeFetch, jsonReply, stalled, stalledBody } from './fakeFetch';
import type { PushMessage, Recipient } from './notify';
import { READ_PAGE_SIZE } from './pages';
import { expoPush, supabaseStore } from './push';

const devices = (count: number): Recipient[] =>
  Array.from({ length: count }, (_, i) => ({
    user_id: `user-${String(Math.floor(i / 10)).padStart(3, '0')}`,
    token: `token-${String(i).padStart(5, '0')}`,
    language: i % 2 === 0 ? 'fr' : 'en',
  }));

describe('supabaseStore: recipients', () => {
  it('reads every device of 120 users with ten devices each, past the 1000-row cap', async () => {
    const all = devices(1200);
    const { admin } = adminReading(all);

    await expect(supabaseStore(admin).recipients(['user-000'], 'digest')).resolves.toEqual(all);
  });

  it('reads push_recipients one bounded range at a time, in a stable order', async () => {
    const { admin, reads } = adminReading(devices(READ_PAGE_SIZE + 1));

    await supabaseStore(admin).recipients(['user-000', 'user-001'], 'digest');

    expect(reads()).toEqual([
      {
        path: '/rest/v1/rpc/push_recipients',
        args: { user_ids: ['user-000', 'user-001'], kind: 'digest' },
        query: { order: 'user_id.asc,token.asc', offset: '0', limit: `${READ_PAGE_SIZE}` },
      },
      {
        path: '/rest/v1/rpc/push_recipients',
        args: { user_ids: ['user-000', 'user-001'], kind: 'digest' },
        query: {
          order: 'user_id.asc,token.asc',
          offset: `${READ_PAGE_SIZE}`,
          limit: `${READ_PAGE_SIZE}`,
        },
      },
    ]);
  });

  it("reads each recipient's Language, and French from a database that doesn't give one", async () => {
    const { admin } = adminReading([
      { user_id: 'alice', token: 'alice-phone', language: 'en' },
      { user_id: 'bob', token: 'bob-phone', language: 'fr' },
      { user_id: 'carol', token: 'carol-phone' },
    ]);

    await expect(
      supabaseStore(admin).recipients(['alice', 'bob', 'carol'], 'digest'),
    ).resolves.toEqual([
      { user_id: 'alice', token: 'alice-phone', language: 'en' },
      { user_id: 'bob', token: 'bob-phone', language: 'fr' },
      { user_id: 'carol', token: 'carol-phone', language: 'fr' },
    ]);
  });

  it('throws when a range cannot be read', async () => {
    await expect(
      supabaseStore(adminFailing('timeout')).recipients(['user-000'], 'digest'),
    ).rejects.toThrow('push_recipients failed: timeout');
  });
});

describe('expoPush: send', () => {
  const messages: PushMessage[] = [
    {
      to: 'ExponentPushToken[a]',
      sound: 'default',
      title: 'Hi',
      body: 'There',
      data: { type: 'digest' },
    },
  ];

  it('gives up on Expo when it does not answer within the timeout', async () => {
    const push = expoPush({ fetch: fakeFetch(stalled).fetch, timeoutMs: 20 });

    await expect(push.send(messages)).rejects.toMatchObject({ name: 'TimeoutError' });
  });

  it('reports a timeout when Expo stalls while sending its answer', async () => {
    const push = expoPush({ fetch: fakeFetch(stalledBody).fetch, timeoutMs: 20 });

    await expect(push.send(messages)).rejects.toMatchObject({ name: 'TimeoutError' });
  });

  it('returns the tickets Expo answers with', async () => {
    const { fetch } = fakeFetch(() => jsonReply({ data: [{ status: 'ok', id: 'ticket-1' }] }));

    await expect(expoPush({ fetch }).send(messages)).resolves.toEqual([
      { status: 'ok', id: 'ticket-1' },
    ]);
  });
});
