import type { EntryWithMedia } from './entry';
import type { CopyEpisode, SeriesCopy } from './mediaCopy';
import { type MarkRef, seriesProgress } from './seriesProgress';

/** What a Now Watching card shows about a Series, worked out from the copy. */
export interface NowWatchingCardView {
  /** Marked Episodes among the numbered ones the copy lists. */
  watched: number;
  /** Numbered Episodes the copy lists; 0 before the Series is in the copy. */
  total: number;
  /** watched / total, for the bar. */
  progress: number;
  /** The Next Episode, Aired or not. */
  nextEpisode: CopyEpisode | null;
  /** Whether the Next Episode has Aired, so it can be Marked from the card. */
  nextEpisodeAired: boolean;
  /** The Series owes the user a date (see SeriesProgress.awaitingDate). */
  awaitingDate: boolean;
  /** Marking the Next Episode makes its Season fully Marked (see
   *  SeriesProgress.completesSeason): the check plays the Season confetti. */
  nextEpisodeCompletesSeason: boolean;
  subtitle: string;
}

/** A Now Watching card: the Series' entry, what the card shows, and its Mark action. */
export interface NowWatchingCardData extends NowWatchingCardView {
  entry: EntryWithMedia;
  /** Marks the Next Episode, rejecting when the Mark did not land. null when there is
   *  none, or it hasn't Aired. */
  markNext: (() => Promise<void>) | null;
}

const NOT_IN_COPY: SeriesCopy = { run: null, seasons: [] };

/**
 * A Series' card in Now Watching, from its copy (null until synced) and the user's
 * Marks, on `today` (YYYY-MM-DD).
 */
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
