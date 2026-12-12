import type { EntryWithMedia } from './entry';
import type { NowWatchingCardData } from './nowWatchingCard';
import type { MarkRef } from './seriesProgress';
import type { HomeRow } from './timeline';

export function hasHomeContent(entries: readonly EntryWithMedia[]): boolean {
  return entries.some((e) => e.status !== 'dropped');
}

type SeasonCard = Pick<NowWatchingCardData, 'nextEpisode' | 'nextEpisodeCompletesSeason'> & {
  entry: Pick<NowWatchingCardData['entry'], 'media_id'>;
};

const sameEpisode = (a: MarkRef, b: MarkRef) =>
  a.seasonNumber === b.seasonNumber && a.episodeNumber === b.episodeNumber;

export function rowCompletesSeason(
  cards: readonly SeasonCard[],
  row: Pick<HomeRow, 'mediaId' | 'episode' | 'check'>,
): boolean {
  const { episode } = row;
  if (row.check !== 'episode' || !episode) return false;
  const card = cards.find((c) => c.entry.media_id === row.mediaId);
  return (
    !!card?.nextEpisode && card.nextEpisodeCompletesSeason && sameEpisode(card.nextEpisode, episode)
  );
}
