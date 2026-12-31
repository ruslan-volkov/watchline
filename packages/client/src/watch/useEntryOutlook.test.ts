/** @jest-environment @stryker-mutator/jest-runner/jest-env/jsdom */
import type { QueryClient } from '@tanstack/react-query';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';

import { useEntryOutlook, type EntryOutlook, watchKeys } from '@watchline/client';
import { renderWithSeededCache } from './cacheFakes';
import type { EntryWithMedia, MediaCopy } from '@watchline/domain';

const entry = (
  id: string,
  mediaType: 'tv' | 'movie',
  tmdbId: number,
  releaseDate: string | null = null,
) =>
  ({
    id,
    media_id: `m-${id}`,
    media: { media_type: mediaType, tmdb_id: tmdbId, release_date: releaseDate },
  }) as EntryWithMedia;

const copy = (tmdbId: number, episodes: number, lastAirs = '2026-01-01'): MediaCopy => ({
  id: `m-${tmdbId}`,
  tmdbId,
  mediaType: 'tv',
  title: 'High Tide',
  posterPath: null,
  backdropPath: null,
  releaseDate: null,
  syncedAt: null,
  run: 'running',
  seasons: [
    {
      seasonNumber: 1,
      name: 'Season 1',
      isSpecial: false,
      episodes: Array.from({ length: episodes }, (_, i) => ({
        seasonNumber: 1,
        episodeNumber: i + 1,
        title: `Episode ${i + 1}`,
        airDate: i === episodes - 1 ? lastAirs : '2026-01-01',
      })),
    },
  ],
});

const mark = (season: number, episode: number) => ({
  season_number: season,
  episode_number: episode,
});

let root: Root;
let seen: ReadonlyMap<string, EntryOutlook>;

function Probe({ entries }: { entries: EntryWithMedia[] }) {
  seen = useEntryOutlook(entries);
  return null;
}

const show = (entries: EntryWithMedia[], seed: (qc: QueryClient) => void) =>
  renderWithSeededCache(root, createElement(Probe, { entries }), seed);

beforeEach(() => {
  root = createRoot(document.createElement('div'));
});

afterEach(async () => {
  await act(async () => root.unmount());
});

describe('useEntryOutlook', () => {
  it('Marks a Series’ Next Episode once it has Aired, and lets it be Completed once all have', async () => {
    await show([entry('a', 'tv', 1), entry('b', 'tv', 2)], (qc) => {
      qc.setQueryData(watchKeys.media('tv', 1), copy(1, 3));
      qc.setQueryData(watchKeys.progress('a'), [mark(1, 1)]);
      qc.setQueryData(watchKeys.media('tv', 2), copy(2, 3, '2026-09-01'));
      qc.setQueryData(watchKeys.progress('b'), [mark(1, 1)]);
    });
    expect(seen.get('a')).toEqual({
      next: { episode: { seasonNumber: 1, episodeNumber: 2 } },
      canComplete: true,
    });
    expect(seen.get('b')).toEqual({
      next: { episode: { seasonNumber: 1, episodeNumber: 2 } },
      canComplete: false,
    });
  });

  it('has nothing to Mark when the Next Episode hasn’t Aired, or when every one is Marked', async () => {
    await show([entry('a', 'tv', 1), entry('b', 'tv', 2)], (qc) => {
      qc.setQueryData(watchKeys.media('tv', 1), copy(1, 2, '2026-09-01'));
      qc.setQueryData(watchKeys.progress('a'), [mark(1, 1)]);
      qc.setQueryData(watchKeys.media('tv', 2), copy(2, 2));
      qc.setQueryData(watchKeys.progress('b'), [mark(1, 1), mark(1, 2)]);
    });
    expect(seen.get('a')).toEqual({ next: null, canComplete: false });
    expect(seen.get('b')).toEqual({ next: null, canComplete: true });
  });

  it('Marks a Movie once it is out, by the User’s today', async () => {
    await show(
      [
        entry('out', 'movie', 3, '2026-06-15'),
        entry('soon', 'movie', 4, '2026-06-16'),
        entry('undated', 'movie', 5, null),
      ],
      () => {},
    );
    expect(seen.get('out')).toEqual({ next: {}, canComplete: true });
    expect(seen.get('soon')).toEqual({ next: null, canComplete: true });
    expect(seen.get('undated')).toEqual({ next: null, canComplete: true });
  });

  it('says nothing of a Series whose copy or Marks are still on their way', async () => {
    await show([entry('c', 'tv', 4), entry('d', 'tv', 5)], (qc) => {
      qc.setQueryData(watchKeys.media('tv', 4), copy(4, 8));
      qc.setQueryData(watchKeys.progress('d'), []);
    });
    expect([...seen.keys()]).toEqual([]);
  });
});
