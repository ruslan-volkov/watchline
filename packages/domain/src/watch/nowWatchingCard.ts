import type { EntryWithMedia } from './entry';
import type { CopyEpisode, SeriesCopy } from './mediaCopy';
import { type MarkRef, seriesProgress } from './seriesProgress';

export interface NowWatchingCardView {
  watched: number;
  total: number;
  progress: number;
  nextEpisode: CopyEpisode | null;
  nextEpisodeAired: boolean;
  awaitingDate: boolean;
  nextEpisodeCompletesSeason: boolean;
  subtitle: string;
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
  const subtitle = !copy
    ? 'Épisodes indisponibles'
    : next
      ? `S${next.seasonNumber}E${next.episodeNumber} · ${p.watched}/${p.total}`
      : p.total
        ? `Terminé · ${p.watched}/${p.total}`
        : 'Épisodes à venir';
  return {
    watched: p.watched,
    total: p.total,
    progress: p.total ? p.watched / p.total : 0,
    nextEpisode: next,
    nextEpisodeAired: next ? p.isAired(next) : false,
    awaitingDate: copy ? p.awaitingDate : false,
    nextEpisodeCompletesSeason: next ? p.completesSeason([next]) !== null : false,
    subtitle,
  };
}
