import type { HomeRow, MarkRef, NowWatchingCardData } from '@watchline/domain';

type Card = Pick<NowWatchingCardData, 'nextEpisode' | 'nextEpisodeCompletesSeason'> & {
  entry: Pick<NowWatchingCardData['entry'], 'media_id'>;
};

const same = (a: MarkRef, b: MarkRef) =>
  a.seasonNumber === b.seasonNumber && a.episodeNumber === b.episodeNumber;

/** Whether a Home row's check, Marking the row's Episode, makes its Season fully Marked: the
 *  Now Watching card of the row's Series says so for its Next Episode, and the row shows that
 *  Episode. The check then throws the Season confetti instead of the spray. */
export function rowCompletesSeason(
  cards: readonly Card[],
  row: Pick<HomeRow, 'mediaId' | 'episode' | 'check'>,
): boolean {
  const { episode } = row;
  if (row.check !== 'episode' || !episode) return false;
  const card = cards.find((c) => c.entry.media_id === row.mediaId);
  return !!card?.nextEpisode && card.nextEpisodeCompletesSeason && same(card.nextEpisode, episode);
}
