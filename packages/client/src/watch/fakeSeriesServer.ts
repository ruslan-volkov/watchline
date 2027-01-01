import { type Answer, jsonReply, stalled } from '@watchline/functions/_shared/fakeFetch';
import type { EntryWithMedia } from '@watchline/domain';
import { readRows } from '../fakeSupabase';

export interface FakeSeries {
  entryId: string;
  tmdbId: number;
  episodes: number;
  marks: number;
}

export const manySeries = (count: number, marks = 2): FakeSeries[] =>
  Array.from({ length: count }, (_, i) => ({
    entryId: `e${i + 1}`,
    tmdbId: i + 1,
    episodes: Math.max(8, marks),
    marks,
  }));

export const watchingEntry = ({ entryId, tmdbId }: FakeSeries) =>
  ({
    id: entryId,
    media_id: `m-${tmdbId}`,
    status: 'watching',
    paused: false,
    updated_at: '2026-01-01T00:00:00Z',
    media: { media_type: 'tv', tmdb_id: tmdbId, synced_at: '2026-01-01T00:00:00Z' },
  }) as EntryWithMedia;

const inList = (url: URL, column: string) =>
  (url.searchParams.get(column) ?? '')
    .replace(/^in\.\(|\)$/g, '')
    .split(',')
    .filter(Boolean);

const mediaRow = ({ tmdbId, episodes }: FakeSeries) => ({
  id: `m-${tmdbId}`,
  tmdb_id: tmdbId,
  media_type: 'tv',
  title: `Series ${tmdbId}`,
  title_en: null,
  poster_path: null,
  backdrop_path: null,
  release_date: null,
  run: 'running',
  synced_at: '2026-01-01T00:00:00Z',
  seasons: [
    {
      season_number: 1,
      name: 'Saison 1',
      name_en: 'Season 1',
      episodes: Array.from({ length: episodes }, (_, i) => ({
        episode_number: i + 1,
        title: `Épisode ${i + 1}`,
        title_en: null,
        air_date: '2026-01-01',
      })),
    },
  ],
});

const markRows = ({ entryId, marks }: FakeSeries) =>
  Array.from({ length: marks }, (_, i) => ({
    id: `${entryId}-${String(i + 1).padStart(5, '0')}`,
    entry_id: entryId,
    season_number: 1,
    episode_number: i + 1,
    watched_at: '2026-01-02',
  }));

export function seriesServer(
  series: FakeSeries[],
  marksHeldUntil: Promise<void> = Promise.resolve(),
) {
  const copies: string[][] = [];
  const marks: string[][] = [];
  const answer: Answer = async (request) => {
    const { url } = request;
    const path = url.pathname + url.search;
    if (url.pathname.endsWith('/media')) {
      const ids = inList(url, 'tmdb_id');
      copies.push(ids);
      return jsonReply(
        readRows(series.filter((s) => ids.includes(String(s.tmdbId))).map(mediaRow), path),
      );
    }
    if (url.pathname.endsWith('/episode_progress')) {
      const ids = inList(url, 'entry_id');
      marks.push(ids);
      await marksHeldUntil;
      return jsonReply(
        readRows(series.filter((s) => ids.includes(s.entryId)).flatMap(markRows), path),
      );
    }
    return stalled(request);
  };
  return { answer, copies, marks };
}
