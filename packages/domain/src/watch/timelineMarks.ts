import type { SeriesCopy } from './mediaCopy';
import { type MarkRef, seriesProgress } from './seriesProgress';
import type { TimelineItem } from './timeline';

/**
 * The Timeline items with entry `entryId`'s Next Episode worked out again from `marks`
 * against the Series' copy, as timeline_items() will once the server has the Marks: so a
 * Mark or an Unmark shows before the server replies. A Series caught up while Running or
 * Unreleased becomes an undated item with no Episode; caught up on any other is dropped.
 * Only the entry's `episode` item moves: one the Mark adds to the Timeline (a first Mark,
 * which starts Watching) comes with the server's answer.
 */
export function withMarks(
  items: readonly TimelineItem[],
  entryId: string,
  copy: SeriesCopy,
  marks: readonly MarkRef[],
  today: string,
): TimelineItem[] {
  const { nextEpisode, awaitingDate } = seriesProgress(copy, marks, today);
  return items.flatMap((item) => {
    if (item.entryId !== entryId || item.kind !== 'episode') return [item];
    if (nextEpisode) {
      const { seasonNumber, episodeNumber, title, airDate } = nextEpisode;
      return [{ ...item, date: airDate, episode: { seasonNumber, episodeNumber, title } }];
    }
    return awaitingDate ? [{ ...item, date: null, episode: null }] : [];
  });
}
