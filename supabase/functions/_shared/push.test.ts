import type { SupabaseClient } from '@supabase/supabase-js';

import type { PushMessage, Recipient } from './notify';
import { READ_PAGE_SIZE } from './pages';
import { expoPush, supabaseStore } from './push';

function stubClient(rows: unknown[], maxRows = 1000, error: { message: string } | null = null) {
  const calls: { fn: string; args: unknown; order: string[]; range?: [number, number] }[] = [];
  const client = {
    rpc(fn: string, args: unknown) {
      const call: (typeof calls)[number] = { fn, args, order: [] };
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

const devices = (count: number): Recipient[] =>
  Array.from({ length: count }, (_, i) => ({
    user_id: `user-${String(Math.floor(i / 10)).padStart(3, '0')}`,
    token: `token-${String(i).padStart(5, '0')}`,
    language: i % 2 === 0 ? 'fr' : 'en',
  }));

describe('supabaseStore: recipients', () => {
  it('reads every device of 120 users with ten devices each, past the 1000-row cap', async () => {
    const all = devices(1200);
    const { client } = stubClient(all);

    await expect(supabaseStore(client).recipients(['user-000'], 'digest')).resolves.toEqual(all);
  });

  it('reads push_recipients one bounded range at a time, in a stable order', async () => {
    const { client, calls } = stubClient(devices(READ_PAGE_SIZE + 1));

    await supabaseStore(client).recipients(['user-000', 'user-001'], 'digest');

    expect(calls).toEqual([
      {
        fn: 'push_recipients',
        args: { user_ids: ['user-000', 'user-001'], kind: 'digest' },
        order: ['user_id', 'token'],
        range: [0, READ_PAGE_SIZE - 1],
      },
      {
        fn: 'push_recipients',
        args: { user_ids: ['user-000', 'user-001'], kind: 'digest' },
        order: ['user_id', 'token'],
        range: [READ_PAGE_SIZE, 2 * READ_PAGE_SIZE - 1],
      },
    ]);
  });

  it("reads each recipient's Language, and French from a database that doesn't give one", async () => {
    const { client } = stubClient([
      { user_id: 'alice', token: 'alice-phone', language: 'en' },
      { user_id: 'bob', token: 'bob-phone', language: 'fr' },
      { user_id: 'carol', token: 'carol-phone' },
    ]);

    await expect(
      supabaseStore(client).recipients(['alice', 'bob', 'carol'], 'digest'),
    ).resolves.toEqual([
      { user_id: 'alice', token: 'alice-phone', language: 'en' },
      { user_id: 'bob', token: 'bob-phone', language: 'fr' },
      { user_id: 'carol', token: 'carol-phone', language: 'fr' },
    ]);
  });

  it('throws when a range cannot be read', async () => {
    const { client } = stubClient([], 1000, { message: 'timeout' });

    await expect(supabaseStore(client).recipients(['user-000'], 'digest')).rejects.toThrow(
      'push_recipients failed: timeout',
    );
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

  const hangingFetch: typeof fetch = (_input, init) =>
    new Promise((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(init.signal?.reason));
    });

  it('gives up on Expo when it does not answer within the timeout', async () => {
    const push = expoPush({ fetch: hangingFetch, timeoutMs: 20 });

    await expect(push.send(messages)).rejects.toMatchObject({ name: 'TimeoutError' });
  });

  it('reports a timeout when Expo stalls while sending its answer', async () => {
    const stallingBody: typeof fetch = async (_input, init) =>
      new Response(
        new ReadableStream({
          start(controller) {
            init?.signal?.addEventListener('abort', () => controller.error(init.signal?.reason));
          },
        }),
        { status: 200 },
      );
    const push = expoPush({ fetch: stallingBody, timeoutMs: 20 });

    await expect(push.send(messages)).rejects.toMatchObject({ name: 'TimeoutError' });
  });

  it('returns the tickets Expo answers with', async () => {
    const answer: typeof fetch = async () =>
      new Response(JSON.stringify({ data: [{ status: 'ok', id: 'ticket-1' }] }), { status: 200 });

    await expect(expoPush({ fetch: answer }).send(messages)).resolves.toEqual([
      { status: 'ok', id: 'ticket-1' },
    ]);
  });
});
