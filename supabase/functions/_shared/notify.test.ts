import { createNotify, type PushStore, type PushTicket, type Recipient } from './notify';
import { fakePush, fakeStore, ok } from './notifyTesting';

const gone: PushTicket = {
  status: 'error',
  message: 'not registered',
  details: { error: 'DeviceNotRegistered' },
};

function devices(count: number): Recipient[] {
  return Array.from({ length: count }, (_, i) => ({ user_id: `user-${i}`, token: `token-${i}` }));
}

const message = {
  text: {
    fr: { title: 'Téléchargement terminé', body: 'Dune est sur le NAS.' },
    en: { title: 'Download complete', body: 'Dune is on the NAS.' },
  },
};
const french = message.text.fr;

beforeEach(() => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('notify', () => {
  it('sends the same Notification to each recipient in their own Language', async () => {
    const { store } = fakeStore([
      { user_id: 'alice', token: 'alice-phone', language: 'fr' },
      { user_id: 'bob', token: 'bob-phone', language: 'en' },
    ]);
    const { push, batches } = fakePush();

    await createNotify({ store, push })(['alice', 'bob'], 'download', message);

    expect(batches.flat().map((m) => [m.to, m.title, m.body])).toEqual([
      ['alice-phone', 'Téléchargement terminé', 'Dune est sur le NAS.'],
      ['bob-phone', 'Download complete', 'Dune is on the NAS.'],
    ]);
  });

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
      { to: 'alice-phone', sound: 'default', ...french, data: { type: 'recommendation' } },
      { to: 'alice-tablet', sound: 'default', ...french, data: { type: 'recommendation' } },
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

  it("sends a user's own message only to that user's devices, in their Language", async () => {
    const { store } = fakeStore([
      { user_id: 'alice', token: 'alice-phone' },
      { user_id: 'alice', token: 'alice-tablet' },
      { user_id: 'bob', token: 'bob-phone', language: 'en' },
    ]);
    const { push, batches } = fakePush();

    await createNotify({ store, push })(['alice', 'bob'], 'digest', {
      text: {
        fr: { title: 'Digest quotidien', body: 'Rien de spécial' },
        en: { title: 'Daily digest', body: 'Nothing special' },
      },
      perUser: {
        bob: {
          fr: { title: 'Une sortie aujourd’hui', body: 'Severance S02E03' },
          en: { title: 'One release today', body: 'Severance S02E03' },
        },
      },
    });

    expect(batches.flat().map((m) => [m.to, m.title, m.body])).toEqual([
      ['alice-phone', 'Digest quotidien', 'Rien de spécial'],
      ['alice-tablet', 'Digest quotidien', 'Rien de spécial'],
      ['bob-phone', 'One release today', 'Severance S02E03'],
    ]);
  });

  it('sends nothing to a user without their own message when there is no shared one', async () => {
    const { store } = fakeStore([
      { user_id: 'alice', token: 'alice-phone' },
      { user_id: 'bob', token: 'bob-phone' },
    ]);
    const { push, batches } = fakePush();

    await createNotify({ store, push })(['alice', 'bob'], 'digest', {
      perUser: {
        bob: {
          fr: { title: 'Une sortie aujourd’hui', body: 'Dune' },
          en: { title: 'One release today', body: 'Dune' },
        },
      },
    });

    expect(batches.flat().map((m) => [m.to, m.title, m.body])).toEqual([
      ['bob-phone', 'Une sortie aujourd’hui', 'Dune'],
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
    const inSecondBatch = 'token-150';
    const { push, batches } = fakePush((m) => (m.to === inSecondBatch ? 'reject' : ok));

    const result = await createNotify({ store, push })(
      all.map((d) => d.user_id),
      'download',
      message,
    );

    expect(batches).toHaveLength(3);
    expect(result).toEqual({ sent: 150, failed: 100, forgotten: 0 });
    expect(console.error).toHaveBeenCalled();
  });

  it('stops sending once Expo times out, and counts the batches it skipped as failed', async () => {
    const all = devices(450);
    const { store } = fakeStore(all);
    const { push, batches } = fakePush((m) => (m.to === 'token-150' ? 'timeout' : ok));

    const result = await createNotify({ store, push })(
      all.map((d) => d.user_id),
      'digest',
      message,
    );

    expect(batches).toHaveLength(2);
    expect(result).toEqual({ sent: 100, failed: 350, forgotten: 0 });
    expect(console.error).toHaveBeenCalledWith(
      'notify: digest: Expo timed out, so the rest was not sent messages=250 batches=3',
    );
  });

  it('still forgets the dead devices of the batches sent before Expo timed out', async () => {
    const all = devices(250);
    const { store, forgotten } = fakeStore(all);
    const { push } = fakePush((m) =>
      m.to === 'token-3' ? gone : m.to === 'token-150' ? 'timeout' : ok,
    );

    const result = await createNotify({ store, push })(
      all.map((d) => d.user_id),
      'digest',
      message,
    );

    expect(forgotten).toEqual(['token-3']);
    expect(result).toEqual({ sent: 99, failed: 151, forgotten: 1 });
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
      recipients: () =>
        Promise.resolve([{ user_id: 'alice', token: 'alice-phone', language: 'fr' }]),
      forget: () => Promise.reject(new Error('connection refused')),
    };

    const result = await createNotify({ store, push })(['alice'], 'download', message);

    expect(result).toEqual({ sent: 0, failed: 1, forgotten: 0 });
    expect(console.error).toHaveBeenCalled();
  });
});
