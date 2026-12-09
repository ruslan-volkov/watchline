import { type Catalogue, CatalogueError, type CatalogueRef, type MediaSnapshot } from './catalogue';
import { fixtureCatalogue } from './fixtureCatalogue';
import { snapshotJson } from './snapshotJson';
import {
  createScheduledSync,
  createSync,
  type MediaStore,
  readCadence,
  type MediaRow,
  readSyncRequest,
  SyncFailed,
} from './sync';

const NOW = new Date('2026-12-01T12:00:00Z');
const hoursAgo = (h: number) => new Date(NOW.getTime() - h * 3600_000).toISOString();

const comete: CatalogueRef = { mediaType: 'movie', tmdbId: 100002 };

/** A copy as the test sets it up; the store turns it into a whole `media` row. */
interface Seed {
  id: string;
  ref: CatalogueRef;
  syncedAt: string | null;
  syncError: string | null;
  snapshot?: MediaSnapshot;
}

const CREATED_AT = '2026-01-01T00:00:00Z';

/** The row apply_media_snapshot writes for a snapshot (0045), synced at `syncedAt`. */
function rowFor(id: string, snapshot: MediaSnapshot, syncedAt: string | null): MediaRow {
  const json = snapshotJson(snapshot);
  return {
    id,
    tmdb_id: json.tmdb_id,
    media_type: json.media_type,
    title: json.title,
    title_en: json.title_en,
    original_title: json.original_title,
    overview: json.overview,
    overview_en: json.overview_en,
    poster_path: json.poster_path,
    backdrop_path: json.backdrop_path,
    release_date: json.release_date,
    run: json.run,
    created_at: CREATED_AT,
    synced_at: syncedAt,
    sync_error: null,
    sync_failed_at: null,
  };
}

/** A copy written before anything about it is known but its ref. */
const bareRow = ({ id, ref, syncedAt, syncError }: Seed): MediaRow => ({
  id,
  tmdb_id: ref.tmdbId,
  media_type: ref.mediaType,
  title: `Media ${ref.tmdbId}`,
  title_en: null,
  original_title: null,
  overview: null,
  overview_en: null,
  poster_path: null,
  backdrop_path: null,
  release_date: null,
  run: null,
  created_at: CREATED_AT,
  synced_at: syncedAt,
  sync_error: syncError,
  sync_failed_at: null,
});

/** The copy as the database keeps it (0023): apply stamps and clears, a failure keeps. */
function memoryStore(
  seeds: Seed[] = [],
  due: Partial<Record<'nightly' | 'weekly', string[]>> = {},
) {
  const key = (ref: CatalogueRef) => `${ref.mediaType}:${ref.tmdbId}`;
  const copy = new Map<string, { row: MediaRow; snapshot?: MediaSnapshot }>(
    seeds.map((s) => [
      key(s.ref),
      {
        row: s.snapshot
          ? { ...rowFor(s.id, s.snapshot, s.syncedAt), sync_error: s.syncError }
          : bareRow(s),
        snapshot: s.snapshot,
      },
    ]),
  );
  const store: MediaStore = {
    async find(target) {
      if ('ref' in target) return copy.get(key(target.ref))?.row ?? null;
      return [...copy.values()].find((c) => c.row.id === target.mediaId)?.row ?? null;
    },
    async apply(snapshot) {
      const id = copy.get(key(snapshot.ref))?.row.id ?? `media-${copy.size + 1}`;
      const row = rowFor(id, snapshot, NOW.toISOString());
      copy.set(key(snapshot.ref), { row, snapshot });
      return row;
    },
    async recordFailure(ref, error) {
      const stored = copy.get(key(ref));
      if (!stored) return null;
      stored.row = { ...stored.row, sync_error: error, sync_failed_at: NOW.toISOString() };
      return stored.row;
    },
    async due(cadence) {
      return due[cadence] ?? [];
    },
  };
  const read = (ref: CatalogueRef) => {
    const stored = copy.get(key(ref));
    return stored ? { ...stored.row, snapshot: stored.snapshot } : null;
  };
  return { store, copy: read };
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
      media: expect.any(Object),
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
      media: expect.any(Object),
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
      media: expect.any(Object),
    });
    expect(copy(comete)).toMatchObject({ snapshot: old, sync_error: 'TMDB said unavailable' });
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

describe('sync answers with the copy', () => {
  /** Comète as the fixtures Catalogue describes it on 2026-12-01. */
  const cometeCopy = {
    tmdb_id: 100002,
    media_type: 'movie',
    title: 'Comète',
    title_en: 'Comet',
    original_title: 'Comète',
    overview: 'Deux astronomes traquent un objet qui ne devrait pas exister.',
    overview_en: 'Two astronomers track an object that shouldn’t exist.',
    poster_path: null,
    backdrop_path: null,
    release_date: '2026-12-02',
    run: null,
  };

  it('answers a fresh copy with its whole Media row', async () => {
    const { store } = memoryStore([
      {
        id: 'm1',
        ref: comete,
        syncedAt: hoursAgo(2),
        syncError: null,
        snapshot: await fixtures.fetch(comete),
      },
    ]);
    const sync = createSync({ store, catalogue: untouchable, now: () => NOW });

    const { media } = await sync({ ref: comete, maxAgeHours: 24 });

    expect(media).toEqual({
      ...cometeCopy,
      id: 'm1',
      created_at: CREATED_AT,
      synced_at: hoursAgo(2),
      sync_error: null,
      sync_failed_at: null,
    });
  });

  it('answers with the copy as the refresh just rewrote it', async () => {
    const { store } = memoryStore([
      { id: 'm1', ref: comete, syncedAt: hoursAgo(48), syncError: 'TMDB was down' },
    ]);
    const sync = createSync({ store, catalogue: fixtures, now: () => NOW });

    const { media } = await sync({ ref: comete, maxAgeHours: 24 });

    expect(media).toEqual({
      ...cometeCopy,
      id: 'm1',
      created_at: CREATED_AT,
      synced_at: NOW.toISOString(),
      sync_error: null,
      sync_failed_at: null,
    });
  });

  it('answers with the older copy and the failure it just recorded', async () => {
    const { store } = memoryStore([
      { id: 'm1', ref: comete, syncedAt: hoursAgo(48), syncError: null },
    ]);
    const sync = createSync({ store, catalogue: failing('unavailable'), now: () => NOW });

    const { media } = await sync({ ref: comete, maxAgeHours: 24 });

    expect(media).toMatchObject({
      id: 'm1',
      title: 'Media 100002',
      synced_at: hoursAgo(48),
      sync_error: 'TMDB said unavailable',
      sync_failed_at: NOW.toISOString(),
    });
  });
});

describe('sync of any existing copy', () => {
  it('answers from a copy days old without asking the Catalogue', async () => {
    const { store } = memoryStore([
      { id: 'm1', ref: comete, syncedAt: hoursAgo(24 * 9), syncError: null },
    ]);
    const sync = createSync({ store, catalogue: untouchable, now: () => NOW });

    await expect(sync({ ref: comete, anyCopy: true })).resolves.toMatchObject({
      mediaId: 'm1',
      syncedAt: hoursAgo(24 * 9),
      refreshed: false,
      error: null,
      media: { id: 'm1', synced_at: hoursAgo(24 * 9) },
    });
  });

  it('answers from a copy that was never synced, named by its id', async () => {
    const { store } = memoryStore([{ id: 'm1', ref: comete, syncedAt: null, syncError: null }]);
    const sync = createSync({ store, catalogue: untouchable, now: () => NOW });

    await expect(sync({ mediaId: 'm1', anyCopy: true })).resolves.toMatchObject({
      mediaId: 'm1',
      syncedAt: null,
      refreshed: false,
    });
  });

  it('fetches from the Catalogue when there is no copy, and answers with the new one', async () => {
    const { store, copy } = memoryStore();
    const sync = createSync({ store, catalogue: fixtures, now: () => NOW });

    await expect(sync({ ref: comete, anyCopy: true })).resolves.toMatchObject({
      mediaId: 'media-1',
      syncedAt: NOW.toISOString(),
      refreshed: true,
      error: null,
      media: { id: 'media-1', title: 'Comète', synced_at: NOW.toISOString() },
    });
    expect(copy(comete)?.snapshot).toEqual(await fixtures.fetch(comete));
  });

  it('fails when there is no copy and the Catalogue has none either', async () => {
    const { store, copy } = memoryStore();
    const sync = createSync({ store, catalogue: failing('not_found'), now: () => NOW });

    await expect(sync({ ref: comete, anyCopy: true })).rejects.toMatchObject({
      kind: 'not_found',
    });
    expect(copy(comete)).toBeNull();
  });
});

describe('scheduled sync', () => {
  const bureau: CatalogueRef = { mediaType: 'tv', tmdbId: 200002 };
  const veilleurs: CatalogueRef = { mediaType: 'tv', tmdbId: 200005 };
  const old = (id: string, ref: CatalogueRef): Seed => ({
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
    expect(copy(comete)?.synced_at).toBe(NOW.toISOString());
    expect(copy(veilleurs)?.synced_at).toBe(NOW.toISOString());
    expect(copy(bureau)?.synced_at).toBe(hoursAgo(48));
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
    expect(copy(comete)?.synced_at).toBe(NOW.toISOString());
    expect(copy(veilleurs)?.synced_at).toBe(NOW.toISOString());
    expect(copy(bureau)).toMatchObject({ synced_at: hoursAgo(48), sync_error: expect.any(String) });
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
    [{ ref: { mediaType: 'tv', tmdbId: 2 }, anyCopy: true }],
    [{ mediaId: 'b0f3c1de-0000-0000-0000-000000000000', anyCopy: true }],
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
    [{ ref: { mediaType: 'movie', tmdbId: 1 }, anyCopy: true, maxAgeHours: 24 }],
    [{ mediaId: 'b0f3c1de-0000-0000-0000-000000000000', anyCopy: true, maxAgeHours: 0 }],
    [{ mediaId: 'b0f3c1de-0000-0000-0000-000000000000' }],
    [{ ref: { mediaType: 'movie', tmdbId: 1 }, anyCopy: false }],
    [{ ref: { mediaType: 'movie', tmdbId: 1 }, anyCopy: 'true' }],
    [{ ref: { mediaType: 'movie', tmdbId: 1 }, anyCopy: 1 }],
    [{ ref: { mediaType: 'book', tmdbId: 1 }, anyCopy: true }],
    [{ mediaId: 'not-a-uuid', anyCopy: true }],
  ])('refuses %j', (body) => {
    expect(readSyncRequest(body)).toBeNull();
  });
});
