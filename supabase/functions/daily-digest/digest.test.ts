import type { Notify } from '../_shared/notify';
import { createDigest, type DigestEntry, type DigestStore } from './digest';

const NOW = new Date('2026-12-01T08:30:00Z');

const veilleurs = {
  id: 'veilleurs',
  mediaType: 'tv' as const,
  title: 'Les Veilleurs',
  releaseDate: null,
};

/**
 * The database as the Digest reads it. `due` is who digest_due_users() answers, in id
 * order; `airing` lists which Series have an Episode on which day.
 */
function fakeStore({
  due = ['alice'],
  entries = [],
  airing = {},
}: {
  due?: string[];
  entries?: DigestEntry[];
  airing?: Record<string, string[]>;
}): DigestStore {
  return {
    dueUsers: async (after, pageSize) => {
      const start = after === null ? 0 : due.indexOf(after) + 1;
      return due.slice(start, start + pageSize);
    },
    entries: async (userId) => entries.filter((e) => e.userId === userId),
    seriesAiringOn: async (mediaIds, day) => mediaIds.filter((id) => airing[day]?.includes(id)),
  };
}

const sent = () =>
  jest.fn<ReturnType<Notify>, Parameters<Notify>>(async () => ({
    sent: 1,
    failed: 0,
    forgotten: 0,
  }));

describe('the Daily Digest', () => {
  it('lists a Watching Series with an Episode airing today in the copy', async () => {
    const notify = sent();
    const store = fakeStore({
      entries: [{ userId: 'alice', status: 'watching', media: veilleurs }],
      airing: { '2026-12-01': ['veilleurs'] },
    });

    const result = await createDigest({ store, notify })(NOW);

    expect(notify).toHaveBeenCalledWith(['alice'], 'digest', {
      perUser: {
        alice: { title: 'Une sortie aujourd’hui', body: 'Les Veilleurs (nouvel épisode)' },
      },
    });
    expect(result).toEqual({ sent: 1, failed: 0, forgotten: 0 });
  });

  it('leaves out a Watching Series with no Episode airing today', async () => {
    const notify = sent();
    const store = fakeStore({
      entries: [{ userId: 'alice', status: 'watching', media: veilleurs }],
      airing: { '2026-11-30': ['veilleurs'] },
    });

    await expect(createDigest({ store, notify })(NOW)).resolves.toEqual({
      sent: 0,
      failed: 0,
      forgotten: 0,
    });
    expect(notify).not.toHaveBeenCalled();
  });

  it('lists a Movie on the Watchlist released today, and nothing that is not Watching or Plan to Watch', async () => {
    const notify = sent();
    const comete = {
      id: 'comete',
      mediaType: 'movie' as const,
      title: 'Comète',
      releaseDate: '2026-12-01',
    };
    const signal = {
      id: 'signal',
      mediaType: 'movie' as const,
      title: 'Signal',
      releaseDate: '2026-12-01',
    };
    const bureau = {
      id: 'bureau',
      mediaType: 'tv' as const,
      title: 'Bureau 14',
      releaseDate: null,
    };
    const store = fakeStore({
      entries: [
        { userId: 'alice', status: 'plan_to_watch', media: comete },
        { userId: 'alice', status: 'completed', media: signal },
        { userId: 'alice', status: 'plan_to_watch', media: bureau },
      ],
      airing: { '2026-12-01': ['bureau'] },
    });

    await createDigest({ store, notify })(NOW);

    expect(notify).toHaveBeenCalledWith(['alice'], 'digest', {
      perUser: { alice: { title: 'Une sortie aujourd’hui', body: 'Comète' } },
    });
  });

  it('pages through the due users, sending each page its own Digests', async () => {
    const notify = sent();
    const users = ['alice', 'bob', 'carol', 'dan', 'erin'];
    const store = fakeStore({
      due: users,
      entries: users
        .filter((u) => u !== 'carol')
        .map((userId) => ({ userId, status: 'watching', media: veilleurs })),
      airing: { '2026-12-01': ['veilleurs'] },
    });
    const dueUsers = jest.spyOn(store, 'dueUsers');

    const result = await createDigest({ store, notify, pageSize: 2 })(NOW);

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

  it('counts the titles and shortens a long list', async () => {
    const notify = sent();
    const series = ['A', 'B', 'C', 'D'].map((t) => ({
      userId: 'alice',
      status: 'watching',
      media: { id: t, mediaType: 'tv' as const, title: t, releaseDate: null },
    }));
    const store = fakeStore({ entries: series, airing: { '2026-12-01': ['A', 'B', 'C', 'D'] } });

    await createDigest({ store, notify })(NOW);

    expect(notify).toHaveBeenCalledWith(['alice'], 'digest', {
      perUser: {
        alice: {
          title: "4 sorties aujourd'hui",
          body: 'A (nouvel épisode), B (nouvel épisode) +2',
        },
      },
    });
  });

  it('sends nothing when the copy cannot be read', async () => {
    const notify = sent();
    const store: DigestStore = {
      ...fakeStore({ entries: [{ userId: 'alice', status: 'watching', media: veilleurs }] }),
      seriesAiringOn: async () => {
        throw new Error('reading episodes failed: timeout');
      },
    };

    await expect(createDigest({ store, notify })(NOW)).rejects.toThrow('reading episodes failed');
    expect(notify).not.toHaveBeenCalled();
  });
});
