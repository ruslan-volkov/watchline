import { createClient } from '@supabase/supabase-js';

import { handleRecommendMedia } from './handler';

const REC = '11111111-1111-4111-8111-111111111111';
const MEDIA = '22222222-2222-4222-8222-222222222222';
const MESSAGE = 'Regarde ça ce soir';

const NOW = new Date('2026-12-25T20:00:00.000Z');

const nudge = { recommendationId: REC, message: MESSAGE };
const recommend = { mediaId: MEDIA, recipientIds: ['bob'], message: MESSAGE };

type Reply = { status?: number; body: unknown };

const outage: Reply = {
  status: 500,
  body: {
    code: '57014',
    message: `canceling statement for ${MESSAGE}`,
    details: `Failing row contains (alice, bob, ${MESSAGE})`,
    hint: null,
  },
};

const healthy: Record<string, Reply> = {
  'GET friendships': { body: [{ user_id: 'alice', friend_id: 'bob' }] },
  'GET profiles': { body: [{ username: 'alice' }] },
  'GET recommendations': {
    body: [
      {
        id: REC,
        recipient_id: 'bob',
        last_nudged_at: null,
        nudge_count: 0,
        media: { title: 'Dune', title_en: null },
        inbox: null,
      },
    ],
  },
  'PATCH recommendations': { body: [{ id: REC }] },
  'PATCH recommendation_inbox': { body: [] },
  'GET media': { body: [{ title: 'Dune', title_en: null }] },
  'POST recommendations': { body: [{ recipient_id: 'bob' }] },
};

async function call(body: unknown, replies: Record<string, Reply | 'unreachable'> = {}) {
  const requests: string[] = [];
  const sent: Record<string, unknown> = {};
  const admin = createClient('http://localhost', 'service-key', {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async (input, init) => {
        const request = `${init?.method ?? 'GET'} ${new URL(String(input)).pathname.split('/').pop()}`;
        requests.push(request);
        if (init?.body) sent[request] = JSON.parse(String(init.body));
        const reply = { ...healthy, ...replies }[request];
        if (!reply) throw new Error(`Unexpected request ${request}`);
        if (reply === 'unreachable')
          throw new TypeError(`error sending request for url (${input})`);
        return new Response(JSON.stringify(reply.body), {
          status: reply.status ?? 200,
          headers: { 'Content-Type': 'application/json' },
        });
      },
    },
  });
  const log = jest.spyOn(console, 'error').mockImplementation(() => {});
  const notify = jest.fn(async () => {});
  const report = jest.fn();
  const response = await handleRecommendMedia(
    new Request('http://localhost/recommend-media', {
      method: 'POST',
      headers: { Authorization: 'Bearer token' },
      body: JSON.stringify(body),
    }),
    { callerOf: async () => ({ id: 'alice' }), admin, notify, report, now: () => NOW },
  );
  const logged = log.mock.calls.map((line) => line.map(String).join(' '));
  log.mockRestore();
  return {
    status: response.status,
    body: await response.json(),
    logged,
    notify,
    report,
    requests,
    sent,
  };
}

describe('handleRecommendMedia', () => {
  it.each([
    ['a Nudge', nudge],
    ['a Recommendation', recommend],
  ])('sends %s and answers ok', async (_, body) => {
    const { status, notify, logged } = await call(body);

    expect(status).toBe(200);
    expect(notify).toHaveBeenCalledTimes(1);
    expect(logged).toEqual([]);
  });

  it.each([
    ['the Friends of a Nudge', nudge, 'GET friendships', 'read the friends'],
    ['the Friends of a Recommendation', recommend, 'GET friendships', 'read the friends'],
    ['the Recommendation', nudge, 'GET recommendations', 'read the Recommendation'],
    ['the Nudge claim', nudge, 'PATCH recommendations', 'claim the Nudge'],
    ['the media', recommend, 'GET media', 'read the media'],
  ])(
    'answers a server error, sends nothing and logs only the code when the database fails on %s',
    async (_, body, request, step) => {
      const answer = await call(body, { [request]: outage });

      expect(answer).toMatchObject({ status: 500, body: { error: 'internal error' } });
      expect(answer.notify).not.toHaveBeenCalled();
      expect(answer.logged).toEqual([`recommend-media: could not ${step} (57014)`]);
      expect(answer.report).toHaveBeenCalledTimes(1);
      expect(answer.report).toHaveBeenCalledWith(
        new Error(`could not ${step} (57014)`),
        expect.objectContaining({ status: 500, userId: 'alice' }),
      );
    },
  );

  it('keeps the address, which carries ids, out of the log when the database is unreachable', async () => {
    const { status, logged, report } = await call(nudge, {
      'PATCH recommendations': 'unreachable',
    });

    expect(status).toBe(500);
    expect(logged).toHaveLength(1);
    expect(logged[0]).toContain('could not claim the Nudge');
    expect(`${logged[0]} ${report.mock.calls[0][0].message}`).not.toMatch(/http|eq\./);
  });

  it.each([
    ['a Recommendation that does not exist', nudge, 'GET recommendations'],
    ['a media that does not exist', recommend, 'GET media'],
  ])('still answers not found for %s', async (_, body, request) => {
    const { status, logged } = await call(body, { [request]: { body: [] } });

    expect(status).toBe(404);
    expect(logged).toEqual([]);
  });

  it.each([{ recommendationId: 'not-a-uuid' }, { mediaId: 'not-a-uuid', recipientIds: ['bob'] }])(
    'answers not found, not a server error, for a malformed id: %j',
    async (body) => {
      const { status, report } = await call(body);

      expect(status).toBe(404);
      expect(report).not.toHaveBeenCalled();
    },
  );

  const nudgedAt = (last_nudged_at: string) => ({
    'GET recommendations': {
      body: [{ id: REC, recipient_id: 'bob', last_nudged_at, nudge_count: 1, media: null }],
    },
  });

  it('answers cooldown a moment before a day has passed since the last Nudge', async () => {
    const { status, body, requests } = await call(nudge, nudgedAt('2026-12-24T20:00:00.001Z'));

    expect(status).toBe(429);
    expect(body).toEqual({ error: 'cooldown' });
    expect(requests).not.toContain('PATCH recommendations');
  });

  it('claims the Nudge at the moment it checked, once a day has passed', async () => {
    const { sent } = await call(nudge, {
      ...nudgedAt('2026-12-24T20:00:00.000Z'),
      'PATCH recommendations': { body: [] },
    });

    expect(sent['PATCH recommendations']).toMatchObject({ last_nudged_at: NOW.toISOString() });
  });

  it('answers cooldown, and sends nothing, when a simultaneous Nudge was claimed first', async () => {
    const { status, body, notify } = await call(nudge, { 'PATCH recommendations': { body: [] } });

    expect(status).toBe(429);
    expect(body).toEqual({ error: 'cooldown' });
    expect(notify).not.toHaveBeenCalled();
  });
});
