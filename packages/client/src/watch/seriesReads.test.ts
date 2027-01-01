/** @jest-environment @stryker-mutator/jest-runner/jest-env/jsdom */
import type { QueryClient } from '@tanstack/react-query';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';

import {
  useNowWatching,
  useSeasonProgress,
  useSeriesMarks,
  useTrack,
  watchKeys,
} from '@watchline/client';
import { type Answer, jsonReply } from '@watchline/functions/_shared/fakeFetch';
import { renderWithSeededCache } from './cacheFakes';
import { manySeries, seriesServer, watchingEntry } from './fakeSeriesServer';
import type { EntryWithMedia, NowWatchingCardData, SeasonProgress } from '@watchline/domain';

let root: Root;
let progress: ReadonlyMap<string, SeasonProgress>;
let cards: NowWatchingCardData[];
let counted: readonly unknown[];
let setStatus: ReturnType<typeof useTrack>['setStatus'];

function Library({ entries }: { entries: EntryWithMedia[] }) {
  counted = useSeriesMarks(entries);
  progress = useSeasonProgress(entries);
  setStatus = useTrack('library').setStatus;
  return null;
}

function Home() {
  cards = useNowWatching().cards;
  return null;
}

const letRepliesLand = async () => {
  for (let i = 0; i < 20; i++) {
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
  }
};

beforeEach(() => {
  root = createRoot(document.createElement('div'));
});

afterEach(async () => {
  await act(async () => root.unmount());
});

describe('the Library', () => {
  it('reads the copies and Marks of 200 Series in batches of at most 50', async () => {
    const series = manySeries(200);
    const server = seriesServer(series);
    const entries = series.map(watchingEntry);
    await renderWithSeededCache(root, createElement(Library, { entries }), () => {}, server.answer);
    await letRepliesLand();

    expect(counted).toHaveLength(400);
    expect(progress.size).toBe(200);
    expect(progress.get('e200')).toEqual({ season: 1, watched: 2, total: 8 });
    expect(server.copies.map((ids) => ids.length)).toEqual([50, 50, 50, 50]);
    expect(server.marks.map((ids) => ids.length)).toEqual([50, 50, 50, 50]);
  });

  it('reads only the Series not already fresh in the cache', async () => {
    const series = manySeries(200);
    const server = seriesServer(series);
    const entries = series.map(watchingEntry);
    const seed = (qc: QueryClient) => {
      for (const s of series.slice(0, 170)) {
        qc.setQueryData(watchKeys.media('tv', s.tmdbId), null);
        qc.setQueryData(watchKeys.progress(s.entryId), []);
      }
    };
    await renderWithSeededCache(root, createElement(Library, { entries }), seed, server.answer);
    await letRepliesLand();

    expect(server.copies).toEqual([series.slice(170).map((s) => String(s.tmdbId))]);
    expect(server.marks).toEqual([series.slice(170).map((s) => s.entryId)]);
  });

  it('leaves each copy in the cache for the Media page', async () => {
    const series = manySeries(3);
    const server = seriesServer(series);
    let cache: QueryClient | undefined;
    const entries = series.map(watchingEntry);
    const seed = (qc: QueryClient) => {
      cache = qc;
    };
    await renderWithSeededCache(root, createElement(Library, { entries }), seed, server.answer);
    await letRepliesLand();

    expect(cache?.getQueryData(watchKeys.media('tv', 2))).toMatchObject({
      id: 'm-2',
      tmdbId: 2,
      mediaType: 'tv',
      seasons: [{ seasonNumber: 1, name: 'Season 1', episodes: expect.any(Array) }],
    });
    expect(cache?.getQueryData(watchKeys.progress('e2'))).toHaveLength(2);
  });

  it('keeps the Marks of a Status change settled while the Marks are loading', async () => {
    const series = manySeries(3);
    let release = () => {};
    const server = seriesServer(
      series,
      new Promise((resolve) => {
        release = resolve;
      }),
    );
    const completed = Array.from({ length: 8 }, (_, i) => ({
      id: `done-${i + 1}`,
      entry_id: 'e1',
      season_number: 1,
      episode_number: i + 1,
      watched_at: '2026-06-15',
    }));
    const answer: Answer = (request) =>
      request.url.pathname.endsWith('/rpc/set_status')
        ? jsonReply({
            entry: { ...watchingEntry(series[0]), status: 'completed' },
            marks: completed,
            previous_status: 'watching',
          })
        : server.answer(request);
    const entries = series.map(watchingEntry);
    await renderWithSeededCache(root, createElement(Library, { entries }), () => {}, answer);
    await letRepliesLand();

    await act(async () => {
      await setStatus({ mediaId: 'm-1', status: 'completed' });
    });
    release();
    await letRepliesLand();

    expect(counted).toHaveLength(8 + 2 + 2);
  });
});

describe('Home', () => {
  it('reads the copies and Marks of 200 Series being watched in batches of at most 50', async () => {
    const series = manySeries(200);
    const server = seriesServer(series);
    const seed = (qc: QueryClient) =>
      qc.setQueryData(watchKeys.entries(), series.map(watchingEntry));
    await renderWithSeededCache(root, createElement(Home), seed, server.answer);
    await letRepliesLand();

    expect(cards).toHaveLength(200);
    expect(cards[199].nextEpisode).toMatchObject({ seasonNumber: 1, episodeNumber: 3 });
    expect(server.copies.map((ids) => ids.length)).toEqual([50, 50, 50, 50]);
    expect(server.marks.map((ids) => ids.length)).toEqual([50, 50, 50, 50]);
  });

  it('keeps a Mark made while the Marks are loading when they land', async () => {
    const series = manySeries(3);
    let release = () => {};
    const server = seriesServer(
      series,
      new Promise((resolve) => {
        release = resolve;
      }),
    );
    const seed = (qc: QueryClient) =>
      qc.setQueryData(watchKeys.entries(), series.map(watchingEntry));
    await renderWithSeededCache(root, createElement(Home), seed, server.answer);
    await letRepliesLand();
    expect(cards[0].nextEpisode).toMatchObject({ episodeNumber: 1 });

    await act(async () => {
      void cards[0].markNext?.();
    });
    await letRepliesLand();
    expect(cards[0].nextEpisode).toMatchObject({ episodeNumber: 2 });

    release();
    await letRepliesLand();
    expect(cards[0].nextEpisode).toMatchObject({ episodeNumber: 2 });
    expect(cards[1].nextEpisode).toMatchObject({ episodeNumber: 3 });
  });

  it('reads the Marks again when a Mark made while they were loading fails', async () => {
    const series = manySeries(3);
    let release = () => {};
    const server = seriesServer(
      series,
      new Promise((resolve) => {
        release = resolve;
      }),
    );
    const answer: Answer = (request) =>
      request.url.pathname.endsWith('/rpc/mark_episodes')
        ? jsonReply({ message: 'down' }, { status: 500 })
        : server.answer(request);
    const seed = (qc: QueryClient) =>
      qc.setQueryData(watchKeys.entries(), series.map(watchingEntry));
    await renderWithSeededCache(root, createElement(Home), seed, answer);
    await letRepliesLand();

    await act(async () => {
      await cards[0].markNext?.().catch(() => {});
    });
    release();
    await letRepliesLand();

    expect(cards[0].nextEpisode).toMatchObject({ episodeNumber: 3 });
  });
});
