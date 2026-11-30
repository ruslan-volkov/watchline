import {
  createNotify,
  type NotificationKind,
  type PushMessage,
  type PushService,
  type PushStore,
  type PushTicket,
  type Recipient,
} from './notify';

const ok: PushTicket = { status: 'ok' };
const gone: PushTicket = {
  status: 'error',
  message: 'not registered',
  details: { error: 'DeviceNotRegistered' },
};

/** Devices registered in the fake database: `count` devices, one per user. */
function devices(count: number): Recipient[] {
  return Array.from({ length: count }, (_, i) => ({ user_id: `user-${i}`, token: `token-${i}` }));
}

function fakeStore(recipients: Recipient[]) {
  const forgotten: string[] = [];
  const asked: { userIds: string[]; kind: NotificationKind }[] = [];
  const store: PushStore = {
    async recipients(userIds, kind) {
      asked.push({ userIds, kind });
      return recipients.filter((r) => userIds.includes(r.user_id));
    },
    async forget(tokens) {
      forgotten.push(...tokens);
      return tokens.length;
    },
  };
  return { store, forgotten, asked };
}

/** Answers every message `ok`, unless `answer` says otherwise for its token. */
function fakePush(answer: (message: PushMessage) => PushTicket | 'reject' = () => ok) {
  const batches: PushMessage[][] = [];
  const push: PushService = {
    async send(messages) {
      batches.push(messages);
      const tickets = messages.map(answer);
      if (tickets.includes('reject')) throw new Error('Expo is down');
      return tickets as PushTicket[];
    },
  };
  return { push, batches };
}

const message = { title: 'Téléchargement terminé', body: 'Dune est sur le NAS.' };

beforeEach(() => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('notify', () => {
  it('sends 250 devices in 3 batches of at most 100', async () => {
    const all = devices(250);
    const { store } = fakeStore(all);
    const { push, batches } = fakePush();
    const notify = createNotify({ store, push });

    await notify(
      all.map((d) => d.user_id),
      'download',
      message,
    );

    expect(batches.map((b) => b.length)).toEqual([100, 100, 50]);
  });

  it('sends one message per device, tagged with the kind and the default sound', async () => {
    const { store } = fakeStore([
      { user_id: 'alice', token: 'alice-phone' },
      { user_id: 'alice', token: 'alice-tablet' },
    ]);
    const { push, batches } = fakePush();

    await createNotify({ store, push })(['alice'], 'recommendation', message);

    expect(batches.flat()).toEqual([
      { to: 'alice-phone', sound: 'default', ...message, data: { type: 'recommendation' } },
      { to: 'alice-tablet', sound: 'default', ...message, data: { type: 'recommendation' } },
    ]);
  });

  it('lets the caller tag the message with another type', async () => {
    const { store, asked } = fakeStore([{ user_id: 'alice', token: 'alice-phone' }]);
    const { push, batches } = fakePush();

    await createNotify({ store, push })(['alice'], 'friend_request', {
      ...message,
      type: 'friend_accepted',
    });

    expect(asked[0].kind).toBe('friend_request');
    expect(batches[0][0].data).toEqual({ type: 'friend_accepted' });
  });

  it("sends a user's own message only to that user's devices", async () => {
    const { store } = fakeStore([
      { user_id: 'alice', token: 'alice-phone' },
      { user_id: 'alice', token: 'alice-tablet' },
      { user_id: 'bob', token: 'bob-phone' },
    ]);
    const { push, batches } = fakePush();

    await createNotify({ store, push })(['alice', 'bob'], 'digest', {
      title: 'Digest quotidien',
      body: 'Rien de spécial',
      perUser: { bob: { title: 'Digest quotidien', body: 'Severance S02E03 sort aujourd’hui.' } },
    });

    expect(batches.flat().map((m) => [m.to, m.body])).toEqual([
      ['alice-phone', 'Rien de spécial'],
      ['alice-tablet', 'Rien de spécial'],
      ['bob-phone', 'Severance S02E03 sort aujourd’hui.'],
    ]);
  });

  it('forgets exactly the devices Expo answers DeviceNotRegistered', async () => {
    const all = devices(150);
    const { store, forgotten } = fakeStore(all);
    const deadTokens = ['token-3', 'token-120'];
    const { push } = fakePush((m) =>
      deadTokens.includes(m.to)
        ? gone
        : m.to === 'token-7'
          ? { status: 'error', message: 'too many', details: { error: 'MessageRateExceeded' } }
          : ok,
    );

    await createNotify({ store, push })(
      all.map((d) => d.user_id),
      'download',
      message,
    );

    expect(forgotten.sort()).toEqual(['token-120', 'token-3']);
  });

  it('logs a batch whose request fails, and still sends the other batches', async () => {
    const all = devices(250);
    const { store } = fakeStore(all);
    // The second batch holds token-100 .. token-199.
    const { push, batches } = fakePush((m) => (m.to === 'token-150' ? 'reject' : ok));

    const result = await createNotify({ store, push })(
      all.map((d) => d.user_id),
      'download',
      message,
    );

    expect(batches).toHaveLength(3);
    expect(result).toEqual({ sent: 150, failed: 100, forgotten: 0 });
    expect(console.error).toHaveBeenCalled();
  });

  it('counts what was sent, what failed and what was forgotten', async () => {
    const all = devices(5);
    const { store } = fakeStore(all);
    const { push } = fakePush((m) =>
      m.to === 'token-0' || m.to === 'token-1'
        ? gone
        : m.to === 'token-2'
          ? { status: 'error', message: 'too many', details: { error: 'MessageRateExceeded' } }
          : ok,
    );

    const result = await createNotify({ store, push })(
      all.map((d) => d.user_id),
      'download',
      message,
    );

    expect(result).toEqual({ sent: 2, failed: 3, forgotten: 2 });
  });

  it('sends no request when nobody has a device with the switch on', async () => {
    const { store } = fakeStore([]);
    const { push, batches } = fakePush();

    const result = await createNotify({ store, push })(['alice'], 'download', message);

    expect(batches).toEqual([]);
    expect(result).toEqual({ sent: 0, failed: 0, forgotten: 0 });
  });

  it('fails when the recipients cannot be read', async () => {
    const { push, batches } = fakePush();
    const store: PushStore = {
      recipients: () => Promise.reject(new Error('connection refused')),
      forget: () => Promise.resolve(0),
    };

    await expect(createNotify({ store, push })(['alice'], 'download', message)).rejects.toThrow(
      'connection refused',
    );
    expect(batches).toEqual([]);
  });

  it('still reports what was sent when forgetting fails', async () => {
    const { push } = fakePush(() => gone);
    const store: PushStore = {
      recipients: () => Promise.resolve([{ user_id: 'alice', token: 'alice-phone' }]),
      forget: () => Promise.reject(new Error('connection refused')),
    };

    const result = await createNotify({ store, push })(['alice'], 'download', message);

    expect(result).toEqual({ sent: 0, failed: 1, forgotten: 0 });
    expect(console.error).toHaveBeenCalled();
  });
});
