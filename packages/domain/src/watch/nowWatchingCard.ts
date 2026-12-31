import type { EntryWithMedia } from './entry';
import type { CopyEpisode, SeriesCopy } from './mediaCopy';
import { type SeasonProgress, seasonProgress } from './seasonProgress';
import {
  type MarkRef,
  type SeriesProgressLine,
  seriesProgress,
  seriesProgressLine,
} from './seriesProgress';

export type NowWatchingSubtitle =
  | SeriesProgressLine
  | { kind: 'episodesUnavailable' | 'episodesUpcoming' };

export interface NowWatchingCardView {
  watched: number;
  total: number;
  progress: number;
  nextEpisode: CopyEpisode | null;
  nextEpisodeAired: boolean;
  awaitingDate: boolean;
  nextEpisodeCompletesSeason: boolean;
  seasonProgress: SeasonProgress | null;
  subtitle: NowWatchingSubtitle;
}

export interface NowWatchingCardData extends NowWatchingCardView {
  entry: EntryWithMedia;
  markNext: (() => Promise<void>) | null;
}

const NOT_IN_COPY: SeriesCopy = { run: null, seasons: [] };

export function nowWatchingCard(
  copy: SeriesCopy | null,
  marks: readonly MarkRef[],
  today: string,
): NowWatchingCardView {
  const p = seriesProgress(copy ?? NOT_IN_COPY, marks, today);
  const next = p.nextEpisode;
  const subtitle: NowWatchingSubtitle = !copy
    ? { kind: 'episodesUnavailable' }
    : p.total
      ? seriesProgressLine(p)
      : { kind: 'episodesUpcoming' };
  return {
    watched: p.watched,
    total: p.total,
    progress: p.total ? p.watched / p.total : 0,
    nextEpisode: next,
    nextEpisodeAired: next ? p.isAired(next) : false,
    awaitingDate: copy ? p.awaitingDate : false,
    nextEpisodeCompletesSeason: next ? p.completesSeason([next]) !== null : false,
    seasonProgress: copy ? seasonProgress(copy, marks) : null,
    subtitle,
  };
}
