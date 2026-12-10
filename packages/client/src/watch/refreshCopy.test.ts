import { QueryClient } from '@tanstack/react-query';
import type { EntryWithMedia, MediaRow } from '@watchline/domain';

import type { Client } from '../createClient';
import type { MediaSync } from '../media/syncMedia';
import { refreshCopy, refreshCopyInBackground } from './refreshCopy';
import { watchKeys } from './watchKeys';

const comete: MediaRow = {
  id: 'media-1',
  tmdb_id: 100002,
  media_type: 'movie',
  title: 'Comète',
  title_en: 'Comet',
  original_title: 'Comète',
  overview: null,
  overview_en: null,
  poster_path: null,
  backdrop_path: null,
  release_date: '2026-12-02',
  run: null,
  created_at: '2026-01-01T00:00:00Z',
  synced_at: '2026-12-09T12:00:00Z',
  sync_error: null,
  sync_failed_at: null,
};

const tracked: EntryWithMedia = {
  id: 'entry-1',
  user_id: 'user-1',
  media_id: comete.id,
  status: 'plan_to_watch',
  rating: null,
  snoozed: false,
  started_at: null,
  finished_at: null,
  created_at: '2026-12-09T12:00:00Z',
  updated_at: '2026-12-09T12:00:00Z',
  last_activity_at: '2026-12-09T12:00:00Z',
  media: { ...comete, synced_at: '2026-12-01T00:00:00Z' },
  notes: null,
};

const ref = { mediaType: 'movie', tmdbId: 100002 } as const;

/** A client whose sync-media answers `answer`, or fails when there is none. */
function fakeClient(answer: Partial<MediaSync> | null) {
  const invoke = jest.fn(async (_name: string, _options: { body: unknown }) =>
    answer
      ? {
          data: { mediaId: comete.id, syncedAt: null, error: null, media: comete, ...answer },
          error: null,
        }
      : { data: null, error: new Error('network down') },
  );
  return { client: { functions: { invoke } } as unknown as Client, invoke };
}

/** A query cache holding the entries list, the copy and the Timeline, all fresh. */
function cache() {
  const qc = new QueryClient();
  qc.setQueryData(watchKeys.entries(), [tracked]);
  qc.setQueryData(watchKeys.media('movie', 100002), { id: comete.id });
  qc.setQueryData(watchKeys.timeline(), []);
  return qc;
}

const isStale = (qc: QueryClient, key: readonly unknown[]) =>
  qc.getQueryState(key)?.isInvalidated ?? false;

describe('refreshCopy', () => {
  it('asks sync-media for a copy no older than a day', async () => {
    const { client, invoke } = fakeClient({ refreshed: false });

    await refreshCopy(client, cache(), ref, true);

    expect(invoke).toHaveBeenCalledWith('sync-media', { body: { ref, maxAgeHours: 24 } });
  });

  it('has the copy, the entries list and the Timeline read again once the copy is refreshed', async () => {
    const { client } = fakeClient({ refreshed: true });
    const qc = cache();

    await refreshCopy(client, qc, ref, true);

    expect(isStale(qc, watchKeys.media('movie', 100002))).toBe(true);
    expect(isStale(qc, watchKeys.entries())).toBe(true);
    expect(isStale(qc, watchKeys.timeline())).toBe(true);
  });

  it('reads nothing again when sync-media left the copy as it was', async () => {
    const { client } = fakeClient({ refreshed: false });
    const qc = cache();

    await refreshCopy(client, qc, ref, true);

    expect(isStale(qc, watchKeys.entries())).toBe(false);
  });
});

describe('refreshCopyInBackground', () => {
  it('refreshes the copy a Track used', async () => {
    const { client } = fakeClient({ refreshed: true });
    const qc = cache();

    await refreshCopyInBackground(client, qc, ref);

    expect(isStale(qc, watchKeys.entries())).toBe(true);
  });

  it('swallows a failed refresh and leaves the Watch Entry as it is', async () => {
    const { client } = fakeClient(null);
    const qc = cache();

    await expect(refreshCopyInBackground(client, qc, ref)).resolves.toBeUndefined();

    expect(qc.getQueryData(watchKeys.entries())).toEqual([tracked]);
    expect(isStale(qc, watchKeys.entries())).toBe(false);
  });
});
