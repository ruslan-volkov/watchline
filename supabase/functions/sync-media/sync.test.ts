import { type Catalogue, CatalogueError, type CatalogueRef, type MediaSnapshot } from './catalogue';
import { fixtureCatalogue } from './fixtureCatalogue';
import {
  createScheduledSync,
  createSync,
  type MediaStore,
  readCadence,
  readSyncRequest,
  SyncFailed,
  type StoredMedia,
} from './sync';

const NOW = new Date('2026-12-01T12:00:00Z');
const hoursAgo = (h: number) => new Date(NOW.getTime() - h * 3600_000).toISOString();

const comete: CatalogueRef = { mediaType: 'movie', tmdbId: 100002 };

/** The copy as the database keeps it (0023): apply stamps and clears, a failure keeps. */
function memoryStore(
  rows: (StoredMedia & { snapshot?: MediaSnapshot })[] = [],
  due: Partial<Record<'nightly' | 'weekly', string[]>> = {},
) {
  const copy = new Map(rows.map((r) => [`${r.ref.mediaType}:${r.ref.tmdbId}`, { ...r }]));
  const key = (ref: CatalogueRef) => `${ref.mediaType}:${ref.tmdbId}`;
  const store: MediaStore = {
    async find(target) {
      if ('ref' in target) return copy.get(key(target.ref)) ?? null;
      return [...copy.values()].find((r) => r.id === target.mediaId) ?? null;
    },
    async apply(snapshot) {
      const row = {
        id: copy.get(key(snapshot.ref))?.id ?? `media-${copy.size + 1}`,
        ref: snapshot.ref,
        syncedAt: NOW.toISOString(),
        syncError: null,
        snapshot,
      };
      copy.set(key(snapshot.ref), row);
      return row;
    },
    async recordFailure(ref, error) {
      const row = copy.get(key(ref));
      if (!row) return null;
      row.syncError = error;
      return row;
    },
    async due(cadence) {
      return due[cadence] ?? [];
    },
  };
  return { store, copy: (ref: CatalogueRef) => copy.get(key(ref)) ?? null };
}

/** A Catalogue that must not be asked. */
const untouchable: Catalogue = {
  fetch: async () => {
    throw new Error('the Catalogue was called');
  },
};

const failing = (kind: 'unavailable' | 'not_found'): Catalogue => ({
  fetch: async () => {
    throw new CatalogueError(kind, `TMDB said ${kind}`);
  },
});

const fixtures = fixtureCatalogue({ today: () => '2026-12-01' });

describe('sync', () => {
  it('copies a Media it has never seen, whole, and says it refreshed', async () => {
    const { store, copy } = memoryStore();
    const sync = createSync({ store, catalogue: fixtures, now: () => NOW });

    const result = await sync({ ref: comete, maxAgeHours: 24 });

    expect(result).toEqual({
      mediaId: 'media-1',
      syncedAt: NOW.toISOString(),
      refreshed: true,
      error: null,
    });
    expect(copy(comete)?.snapshot).toEqual(await fixtures.fetch(comete));
  });

  it('answers from a fresh copy without asking the Catalogue', async () => {
    const { store } = memoryStore([
      { id: 'm1', ref: comete, syncedAt: hoursAgo(23), syncError: null },
    ]);
    const sync = createSync({ store, catalogue: untouchable, now: () => NOW });

    await expect(sync({ ref: comete, maxAgeHours: 24 })).resolves.toEqual({
      mediaId: 'm1',
      syncedAt: hoursAgo(23),
      refreshed: false,
      error: null,
    });
  });

  it.each([
    ['older than maxAgeHours', hoursAgo(25), 24],
    ['never synced (a row from before the copy)', null, 1_000_000],
    ['anything, when maxAgeHours is 0', hoursAgo(0), 0],
  ])('refreshes a copy %s', async (_label, syncedAt, maxAgeHours) => {
    const { store } = memoryStore([{ id: 'm1', ref: comete, syncedAt, syncError: null }]);
    const sync = createSync({ store, catalogue: fixtures, now: () => NOW });

    await expect(sync({ ref: comete, maxAgeHours })).resolves.toMatchObject({
      mediaId: 'm1',
      syncedAt: NOW.toISOString(),
      refreshed: true,
    });
  });

  it('keeps the older copy when the Catalogue fails, and returns it with the error', async () => {
    const old = await fixtures.fetch(comete);
    const { store, copy } = memoryStore([
      { id: 'm1', ref: comete, syncedAt: hoursAgo(48), syncError: null, snapshot: old },
    ]);
    const sync = createSync({ store, catalogue: failing('unavailable'), now: () => NOW });

    await expect(sync({ ref: comete, maxAgeHours: 24 })).resolves.toEqual({
      mediaId: 'm1',
      syncedAt: hoursAgo(48),
      refreshed: false,
      error: 'unavailable',
    });
    expect(copy(comete)).toMatchObject({ snapshot: old, syncError: 'TMDB said unavailable' });
  });

  it.each(['unavailable', 'not_found'] as const)(
    'fails and writes nothing when there is no copy and the Catalogue is %s',
    async (kind) => {
      const { store, copy } = memoryStore();
      const sync = createSync({ store, catalogue: failing(kind), now: () => NOW });

      const failure = sync({ ref: comete, maxAgeHours: 24 });
      await expect(failure).rejects.toBeInstanceOf(SyncFailed);
      await expect(failure).rejects.toMatchObject({ kind });
      expect(copy(comete)).toBeNull();
    },
  );

  it('syncs a Media named by its id', async () => {
    const { store } = memoryStore([{ id: 'm1', ref: comete, syncedAt: null, syncError: null }]);
    const sync = createSync({ store, catalogue: fixtures, now: () => NOW });

    await expect(sync({ mediaId: 'm1', maxAgeHours: 24 })).resolves.toMatchObject({
      mediaId: 'm1',
      refreshed: true,
    });
  });

  it('fails "not found" for a media id with no copy, without asking the Catalogue', async () => {
    const sync = createSync({ store: memoryStore().store, catalogue: untouchable, now: () => NOW });

    await expect(sync({ mediaId: 'nope', maxAgeHours: 24 })).rejects.toMatchObject({
      kind: 'not_found',
    });
  });
});

describe('scheduled sync', () => {
  const bureau: CatalogueRef = { mediaType: 'tv', tmdbId: 200002 };
  const veilleurs: CatalogueRef = { mediaType: 'tv', tmdbId: 200005 };
  const old = (id: string, ref: CatalogueRef): StoredMedia => ({
    id,
    ref,
    syncedAt: hoursAgo(48),
    syncError: null,
  });

  /** Fails for one Media only, answers from the fixtures for the rest. */
  const failingFor = (bad: CatalogueRef, how: () => never): Catalogue => ({
    fetch: async (ref) => (ref.tmdbId === bad.tmdbId ? how() : fixtures.fetch(ref)),
  });

  beforeEach(() => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  it('refreshes every Media due for the cadence, and only those', async () => {
    const { store, copy } = memoryStore(
      [old('m1', comete), old('m2', bureau), old('m3', veilleurs)],
      { nightly: ['m1', 'm3'], weekly: ['m2'] },
    );
    const run = createScheduledSync({ store, catalogue: fixtures, now: () => NOW });

    await expect(run('nightly')).resolves.toEqual({
      cadence: 'nightly',
      due: 2,
      refreshed: 2,
      failed: [],
    });
    expect(copy(comete)?.syncedAt).toBe(NOW.toISOString());
    expect(copy(veilleurs)?.syncedAt).toBe(NOW.toISOString());
    expect(copy(bureau)?.syncedAt).toBe(hoursAgo(48));
  });

  it.each([
    [
      'the Catalogue is unavailable for it',
      () => {
        throw new CatalogueError('unavailable', 'TMDB is down');
      },
      'unavailable',
    ],
    [
      'the fetch crashes',
      () => {
        throw new TypeError('boom');
      },
      'unavailable',
    ],
  ])('keeps going when %s, and reports that Media', async (_label, how, error) => {
    const { store, copy } = memoryStore(
      [old('m1', comete), old('m2', bureau), old('m3', veilleurs)],
      { weekly: ['m1', 'm2', 'm3'] },
    );
    const run = createScheduledSync({
      store,
      catalogue: failingFor(bureau, how as () => never),
      now: () => NOW,
    });

    await expect(run('weekly')).resolves.toEqual({
      cadence: 'weekly',
      due: 3,
      refreshed: 2,
      failed: [{ mediaId: 'm2', error }],
    });
    expect(copy(comete)?.syncedAt).toBe(NOW.toISOString());
    expect(copy(veilleurs)?.syncedAt).toBe(NOW.toISOString());
    expect(copy(bureau)).toMatchObject({ syncedAt: hoursAgo(48), syncError: expect.any(String) });
  });

  it('keeps going when writing one Media fails', async () => {
    const { store } = memoryStore([old('m1', comete), old('m2', bureau)], {
      nightly: ['m1', 'm2'],
    });
    const apply = store.apply;
    store.apply = async (snapshot) => {
      if (snapshot.ref.tmdbId === comete.tmdbId) throw new Error('apply_media_snapshot failed');
      return apply(snapshot);
    };
    const run = createScheduledSync({ store, catalogue: fixtures, now: () => NOW });

    await expect(run('nightly')).resolves.toEqual({
      cadence: 'nightly',
      due: 2,
      refreshed: 1,
      failed: [{ mediaId: 'm1', error: 'internal' }],
    });
  });

  it('leaves a copy refreshed in the last few hours alone', async () => {
    const { store } = memoryStore(
      [{ id: 'm1', ref: comete, syncedAt: hoursAgo(1), syncError: null }],
      { nightly: ['m1'] },
    );
    const run = createScheduledSync({ store, catalogue: untouchable, now: () => NOW });

    await expect(run('nightly')).resolves.toEqual({
      cadence: 'nightly',
      due: 1,
      refreshed: 0,
      failed: [],
    });
  });
});

describe('readCadence', () => {
  it.each(['nightly', 'weekly'])('accepts %s', (cadence) => {
    expect(readCadence({ cadence })).toBe(cadence);
  });

  it.each([[null], [{}], [{ cadence: 'hourly' }], [{ ref: { mediaType: 'tv', tmdbId: 1 } }]])(
    'refuses %j',
    (body) => {
      expect(readCadence(body)).toBeNull();
    },
  );
});

describe('readSyncRequest', () => {
  it.each([
    [{ ref: { mediaType: 'movie', tmdbId: 1 }, maxAgeHours: 24 }],
    [{ mediaId: 'b0f3c1de-0000-0000-0000-000000000000', maxAgeHours: 0 }],
  ])('accepts %j', (body) => {
    expect(readSyncRequest(body)).toEqual(body);
  });

  it.each([
    [null],
    [{ ref: { mediaType: 'movie', tmdbId: 1 } }],
    [{ ref: { mediaType: 'movie', tmdbId: 1 }, maxAgeHours: -1 }],
    [{ ref: { mediaType: 'book', tmdbId: 1 }, maxAgeHours: 24 }],
    [{ ref: { mediaType: 'movie', tmdbId: 1.5 }, maxAgeHours: 24 }],
    [{ mediaId: 42, maxAgeHours: 24 }],
  ])('refuses %j', (body) => {
    expect(readSyncRequest(body)).toBeNull();
  });
});
