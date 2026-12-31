/** @jest-environment @stryker-mutator/jest-runner/jest-env/jsdom */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, createElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';

import {
  type Client,
  ClientProvider,
  type MediaProvider,
  useSeasonProgress,
  watchKeys,
} from '@watchline/client';
import type { EntryWithMedia, MediaCopy, SeasonProgress } from '@watchline/domain';

const entry = (id: string, mediaType: 'tv' | 'movie', tmdbId: number) =>
  ({
    id,
    media_id: `m-${id}`,
    media: { media_type: mediaType, tmdb_id: tmdbId },
  }) as EntryWithMedia;

const copy = (tmdbId: number, episodes: number): MediaCopy => ({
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
        airDate: '2026-01-01',
      })),
    },
  ],
});

const mark = (season: number, episode: number) => ({
  season_number: season,
  episode_number: episode,
});

let root: Root;
let seen: ReadonlyMap<string, SeasonProgress>;

function Probe({ entries }: { entries: EntryWithMedia[] }) {
  seen = useSeasonProgress(entries);
  return null;
}

async function show(entries: EntryWithMedia[], seed: (qc: QueryClient) => void) {
  const qc = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
  seed(qc);
  const never = new Promise<never>(() => {});
  const client = { from: () => never } as unknown as Client;
  const wrap = (children: ReactNode) =>
    createElement(
      QueryClientProvider,
      { client: qc },
      createElement(ClientProvider, {
        client,
        supabaseUrl: 'http://localhost',
        catalogue: {} as MediaProvider,
        track: jest.fn(),
        session: { userId: 'user-1', timeZone: null },
        language: 'en',
        children,
      }),
    );
  await act(async () => root.render(wrap(createElement(Probe, { entries }))));
}

beforeEach(() => {
  root = createRoot(document.createElement('div'));
});

afterEach(async () => {
  await act(async () => root.unmount());
});

describe('useSeasonProgress', () => {
  it('gives each Series its Season Progress, by entry', async () => {
    await show([entry('a', 'tv', 1), entry('b', 'tv', 2)], (qc) => {
      qc.setQueryData(watchKeys.media('tv', 1), copy(1, 8));
      qc.setQueryData(watchKeys.progress('a'), [mark(1, 1), mark(1, 2)]);
      qc.setQueryData(watchKeys.media('tv', 2), copy(2, 6));
      qc.setQueryData(watchKeys.progress('b'), []);
    });
    expect(seen.get('a')).toEqual({ season: 1, watched: 2, total: 8 });
    expect(seen.get('b')).toEqual({ season: 1, watched: 0, total: 6 });
  });

  it('gives a Movie none, nor a Series whose copy or Marks are still on their way', async () => {
    await show([entry('m', 'movie', 3), entry('c', 'tv', 4), entry('d', 'tv', 5)], (qc) => {
      qc.setQueryData(watchKeys.media('tv', 4), copy(4, 8));
      qc.setQueryData(watchKeys.progress('d'), []);
    });
    expect([...seen.keys()]).toEqual([]);
  });
});
