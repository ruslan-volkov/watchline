import type { SeriesCopy } from './mediaCopy';
import { countedEpisodes, type MarkRef } from './seriesProgress';

export interface SeasonProgress {
  season: number | null;
  watched: number;
  total: number;
}

export function seasonProgress(series: SeriesCopy, marks: readonly MarkRef[]): SeasonProgress {
  const { numbered, isWatched, nextEpisode } = countedEpisodes(series, marks);
  const season = nextEpisode?.seasonNumber ?? null;
  const listed = season === null ? numbered : numbered.filter((e) => e.seasonNumber === season);
  return { season, watched: listed.filter(isWatched).length, total: listed.length };
}
