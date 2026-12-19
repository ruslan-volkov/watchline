import type { Notify } from '../_shared/notify';
import { sentToAlice } from '../_shared/notifyTesting';
import {
  createDigest,
  type DigestItem,
  type DigestStore,
  digestMessage,
  digestTally,
} from './digest';

const comete: DigestItem = { kind: 'release', title: 'Comète', title_en: 'Comet' };
const veilleurs: DigestItem = { kind: 'episode', title: 'Les Veilleurs', title_en: 'The Watchers' };
const premiere: DigestItem = { kind: 'premiere', title: 'Bureau 14', title_en: null };

const french = (items: DigestItem[]) => digestMessage(items)?.fr;

describe('digestMessage', () => {
  it('announces one Movie by its title', () => {
    expect(french([comete])).toEqual({ title: 'Une sortie aujourd’hui', body: 'Comète' });
  });

  it('suffixes an Episode « (nouvel épisode) », and not a Premiere', () => {
    expect(french([veilleurs])).toEqual({
      title: 'Une sortie aujourd’hui',
      body: 'Les Veilleurs (nouvel épisode)',
    });
    expect(french([premiere])).toEqual({
      title: 'Une sortie aujourd’hui',
      body: 'Bureau 14',
    });
  });

  it('lists up to three titles', () => {
    expect(french([comete, veilleurs, premiere])).toEqual({
      title: "3 sorties aujourd'hui",
      body: 'Comète, Les Veilleurs (nouvel épisode), Bureau 14',
    });
  });

  it('shortens four or more to two and « +N »', () => {
    const fifth: DigestItem = { kind: 'release', title: 'Signal', title_en: null };
    expect(french([veilleurs, comete, premiere, fifth])).toEqual({
      title: "4 sorties aujourd'hui",
      body: 'Les Veilleurs (nouvel épisode), Comète +2',
    });
  });

  it('is no message when nothing is out', () => {
    expect(digestMessage([])).toBeNull();
  });
});

describe('the Daily Digest in each Language', () => {
  async function sent(items: DigestItem[], language: 'fr' | 'en') {
    const text = digestMessage(items);
    if (!text) throw new Error('no Digest');
    const [push] = await sentToAlice({ text }, 'digest', language);
    return [push.title, push.body];
  }

  it('reaches a recipient who reads English in English, with English titles', async () => {
    expect(await sent([comete], 'en')).toEqual(['One release today', 'Comet']);
    expect(await sent([veilleurs, comete], 'en')).toEqual([
      '2 releases today',
      'The Watchers (new episode), Comet',
    ]);
  });

  it('falls back to the French title when a Media has no English one', async () => {
    expect(await sent([premiere, comete], 'en')).toEqual(['2 releases today', 'Bureau 14, Comet']);
  });

  it('reaches a recipient who reads French in French, with French titles', async () => {
    expect(await sent([veilleurs, comete], 'fr')).toEqual([
      "2 sorties aujourd'hui",
      'Les Veilleurs (nouvel épisode), Comète',
    ]);
  });
});

function fakeStore({
  due = ['alice'],
  items = {},
}: {
  due?: string[];
  items?: Record<string, DigestItem[]>;
}): DigestStore {
  return {
    dueUsers: async (after, pageSize) => {
      const start = after === null ? 0 : due.indexOf(after) + 1;
      return due.slice(start, start + pageSize);
    },
    items: async (userIds) =>
      Object.fromEntries(userIds.filter((u) => items[u]).map((u) => [u, items[u]])),
  };
}

const sent = () =>
  jest.fn<ReturnType<Notify>, Parameters<Notify>>(async () => ({
    sent: 1,
    failed: 0,
    forgotten: 0,
  }));

describe('the Daily Digest', () => {
  it('sends each due user their own message, built from their items of today', async () => {
    const notify = sent();
    const store = fakeStore({
      due: ['alice', 'bob'],
      items: { alice: [veilleurs], bob: [comete, premiere] },
    });

    const result = await createDigest({ store, notify })();

    expect(notify).toHaveBeenCalledWith(['alice', 'bob'], 'digest', {
      perUser: {
        alice: {
          fr: { title: 'Une sortie aujourd’hui', body: 'Les Veilleurs (nouvel épisode)' },
          en: { title: 'One release today', body: 'The Watchers (new episode)' },
        },
        bob: {
          fr: { title: "2 sorties aujourd'hui", body: 'Comète, Bureau 14' },
          en: { title: '2 releases today', body: 'Comet, Bureau 14' },
        },
      },
    });
    expect(result).toEqual({ sent: 1, failed: 0, forgotten: 0 });
  });

  it('sends no Digest to a user with nothing out today', async () => {
    const notify = sent();
    const store = fakeStore({ due: ['alice', 'bob'], items: { bob: [comete] } });

    await createDigest({ store, notify })();

    expect(notify).toHaveBeenCalledWith(['bob'], 'digest', {
      perUser: {
        bob: {
          fr: { title: 'Une sortie aujourd’hui', body: 'Comète' },
          en: { title: 'One release today', body: 'Comet' },
        },
      },
    });
  });

  it('sends nothing at all when nobody has anything out', async () => {
    const notify = sent();

    await expect(createDigest({ store: fakeStore({}), notify })()).resolves.toEqual({
      sent: 0,
      failed: 0,
      forgotten: 0,
    });
    expect(notify).not.toHaveBeenCalled();
  });

  it('pages through the due users, sending each page its own Digests', async () => {
    const notify = sent();
    const users = ['alice', 'bob', 'carol', 'dan', 'erin'];
    const store = fakeStore({
      due: users,
      items: Object.fromEntries(users.filter((u) => u !== 'carol').map((u) => [u, [veilleurs]])),
    });
    const dueUsers = jest.spyOn(store, 'dueUsers');

    const result = await createDigest({ store, notify, pageSize: 2 })();

    expect(dueUsers.mock.calls).toEqual([
      [null, 2],
      ['bob', 2],
      ['dan', 2],
    ]);
    expect(notify.mock.calls.map(([userIds]) => userIds)).toEqual([
      ['alice', 'bob'],
      ['dan'],
      ['erin'],
    ]);
    expect(result).toEqual({ sent: 3, failed: 0, forgotten: 0 });
  });

  it("reads each page's items in one call, not one per user", async () => {
    const users = ['alice', 'bob', 'carol', 'dan', 'erin'];
    const store = fakeStore({ due: users, items: { alice: [veilleurs] } });
    const items = jest.spyOn(store, 'items');

    await createDigest({ store, notify: sent(), pageSize: 2 })();

    expect(items.mock.calls).toEqual([[['alice', 'bob']], [['carol', 'dan']], [['erin']]]);
  });

  it("sends nothing when a user's items cannot be read", async () => {
    const notify = sent();
    const store: DigestStore = {
      ...fakeStore({ items: { alice: [comete] } }),
      items: async () => {
        throw new Error('reading digest items failed: timeout');
      },
    };

    await expect(createDigest({ store, notify })()).rejects.toThrow('reading digest items failed');
    expect(notify).not.toHaveBeenCalled();
  });

  it('leaves the counts of the pages it finished when a later page fails', async () => {
    const notify = sent();
    const healthy = fakeStore({ due: ['alice', 'bob', 'carol'], items: { alice: [comete] } });
    const store: DigestStore = {
      ...healthy,
      items: async (userIds) => {
        if (userIds.includes('carol')) throw new Error('reading digest items failed: timeout');
        return healthy.items(userIds);
      },
    };
    const tally = digestTally();

    await expect(createDigest({ store, notify, pageSize: 2 })(tally)).rejects.toThrow(
      'reading digest items failed',
    );

    expect(tally).toEqual({ pages: 1, users: 2, sent: 1, failed: 0, forgotten: 0 });
  });
});
