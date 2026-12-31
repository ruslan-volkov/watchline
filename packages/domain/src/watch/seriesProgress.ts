import type { CopyEpisode, SeriesCopy } from './mediaCopy';

export interface MarkRef {
  seasonNumber: number;
  episodeNumber: number;
}

export interface SeriesProgress {
  watched: number;
  total: number;
  nextEpisode: CopyEpisode | null;
  lastAired: CopyEpisode | null;
  allAired: boolean;
  isAired(episode: { airDate: string | null }): boolean;
  awaitingDate: boolean;
  defaultSeason: number | null;
  earlierUnwatched(episode: MarkRef): CopyEpisode[];
  season(seasonNumber: number): { aired: CopyEpisode[]; airedUnwatched: CopyEpisode[] };
  completesSeason(episodes: readonly MarkRef[]): number | null;
}

const key = (e: MarkRef) => `${e.seasonNumber}-${e.episodeNumber}`;

const byNumber = (a: MarkRef, b: MarkRef) =>
  a.seasonNumber - b.seasonNumber || a.episodeNumber - b.episodeNumber;

export const isUpTo = (episode: MarkRef, last: MarkRef) => byNumber(episode, last) <= 0;

export function countedEpisodes(series: SeriesCopy, marks: readonly MarkRef[]) {
  const numbered = series.seasons
    .filter((s) => !s.isSpecial)
    .flatMap((s) => s.episodes)
    .sort(byNumber);
  const marked = new Set(marks.map(key));
  const isWatched = (e: MarkRef) => marked.has(key(e));
  const furthest = numbered.findLastIndex(isWatched);
  return { numbered, isWatched, furthest, nextEpisode: numbered[furthest + 1] ?? null };
}

export function seriesProgress(
  series: SeriesCopy,
  marks: readonly MarkRef[],
  today: string,
): SeriesProgress {
  const { numbered, isWatched, furthest, nextEpisode } = countedEpisodes(series, marks);

  const isAired = (e: { airDate: string | null }) => e.airDate !== null && e.airDate <= today;

  return {
    watched: numbered.filter(isWatched).length,
    total: numbered.length,
    nextEpisode,
    lastAired: numbered.findLast(isAired) ?? null,
    allAired: numbered.length > 0 && numbered.every(isAired),
    isAired,
    awaitingDate: nextEpisode
      ? nextEpisode.airDate === null
      : series.run === 'running' || series.run === 'unreleased',
    defaultSeason:
      furthest >= 0
        ? (nextEpisode?.seasonNumber ?? null)
        : (numbered.find((e) => isAired(e) && !isWatched(e))?.seasonNumber ?? null),
    // Nothing numbered sorts before a Special (Season 0), so tapping one asks nothing.
    earlierUnwatched: (episode) =>
      numbered.filter((e) => byNumber(e, episode) < 0 && isAired(e) && !isWatched(e)),
    season: (seasonNumber) => {
      const listed = series.seasons.find((s) => s.seasonNumber === seasonNumber);
      const aired = (listed?.episodes ?? []).filter(isAired).sort(byNumber);
      return { aired, airedUnwatched: aired.filter((e) => !isWatched(e)) };
    },
    completesSeason: (episodes) => {
      const marking = new Set(episodes.map(key));
      const isFullyMarked = (listed: CopyEpisode[], mark: (e: MarkRef) => boolean) =>
        listed.length > 0 && listed.every((e) => isAired(e) && mark(e));
      const completed = series.seasons.filter(
        (s) =>
          !s.isSpecial &&
          isFullyMarked(s.episodes, (e) => isWatched(e) || marking.has(key(e))) &&
          !isFullyMarked(s.episodes, isWatched),
      );
      return completed.length ? Math.max(...completed.map((s) => s.seasonNumber)) : null;
    },
  };
}

export type SeriesProgressLine =
  | { kind: 'next'; season: number; episode: number; watched: number; total: number }
  | { kind: 'upToDate'; watched: number; total: number };

export function seriesProgressLine({
  nextEpisode,
  watched,
  total,
}: Pick<SeriesProgress, 'nextEpisode' | 'watched' | 'total'>): SeriesProgressLine {
  if (!nextEpisode) return { kind: 'upToDate', watched, total };
  const { seasonNumber: season, episodeNumber: episode } = nextEpisode;
  return { kind: 'next', season, episode, watched, total };
}
