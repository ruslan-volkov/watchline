import type { MediaRow } from '@watchline/domain';

import type { Client } from '../createClient';
import { type MediaSync, mustRereadCopy, syncMedia } from './syncMedia';

const media: MediaRow = {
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
  synced_at: '2020-01-01T00:00:00Z',
  sync_error: null,
  sync_failed_at: null,
};

const synced = {
  mediaId: 'media-1',
  syncedAt: '2026-12-08T10:00:00Z',
  error: null,
  media,
};

describe('mustRereadCopy', () => {
  it('re-reads a copy sync-media just refreshed', () => {
    expect(mustRereadCopy(true, { ...synced, refreshed: true })).toBe(true);
  });

  it('re-reads when there was no copy, even if another device synced it first', () => {
    expect(mustRereadCopy(false, { ...synced, refreshed: false })).toBe(true);
  });

  it('keeps the stored copy when sync-media left it as it was', () => {
    expect(mustRereadCopy(true, { ...synced, refreshed: false })).toBe(false);
  });
});

describe('syncMedia', () => {
  const answer: MediaSync = {
    mediaId: 'media-1',
    syncedAt: '2020-01-01T00:00:00Z',
    refreshed: false,
    error: null,
    media,
  };

  /** A client whose sync-media answers `answer`, keeping each request it was sent. */
  function fakeClient() {
    const invoke = jest.fn(async (_name: string, _options: { body: unknown }) => ({
      data: answer,
      error: null,
    }));
    return { client: { functions: { invoke } } as unknown as Client, invoke };
  }

  it('asks for a copy no older than a day by default', async () => {
    const { client, invoke } = fakeClient();

    await syncMedia(client, { ref: { mediaType: 'movie', tmdbId: 100002 } });

    expect(invoke).toHaveBeenCalledWith('sync-media', {
      body: { ref: { mediaType: 'movie', tmdbId: 100002 }, maxAgeHours: 24 },
    });
  });

  it('asks for a copy no older than the given age', async () => {
    const { client, invoke } = fakeClient();

    await syncMedia(client, { mediaId: 'media-1' }, { maxAgeHours: 0 });

    expect(invoke).toHaveBeenCalledWith('sync-media', {
      body: { mediaId: 'media-1', maxAgeHours: 0 },
    });
  });

  it('asks for any existing copy, however old', async () => {
    const { client, invoke } = fakeClient();

    await syncMedia(client, { ref: { mediaType: 'movie', tmdbId: 100002 } }, { anyCopy: true });

    expect(invoke).toHaveBeenCalledWith('sync-media', {
      body: { ref: { mediaType: 'movie', tmdbId: 100002 }, anyCopy: true },
    });
  });

  it('answers with the copy sync-media sent', async () => {
    const { client } = fakeClient();

    const result = await syncMedia(client, { mediaId: 'media-1' }, { anyCopy: true });

    expect(result.media).toEqual(media);
  });
});
