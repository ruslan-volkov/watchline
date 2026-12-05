import { useMemo, useRef } from 'react';

import type { EntryChange } from './api';
import { type EntryWithMedia, nowWatchingCard, type NowWatchingCardData } from '@watchline/domain';
import { useMarkEpisodes } from './useMarkEpisodes';
import { useToday } from './useToday';
import { useWatchingSeries } from './useWatchingSeries';

/**
 * The Series the user is Watching, each as a card worked out from Watchline's copy of
 * the Series and the user's Marks: Progress, the Next Episode, the Catch-up count, and
 * a `markNext` action for the Next Episode once it has Aired.
 *
 * The copies and Marks come from useWatchingSeries, under the same keys as the detail
 * screen's, so a Mark made on one shows on the other. `onMarked` gets what each
 * `markNext` changed, so the screen can offer the Rating sheet when it Completed the
 * Series (useRatingOffer). A Mark that fails rejects what `markNext` returns, for the
 * screen to show.
 */
export function useNowWatching(onMarked?: (change: EntryChange, entry: EntryWithMedia) => void): {
  cards: NowWatchingCardData[];
  isLoading: boolean;
} {
  const { watching, copies, marks } = useWatchingSeries();
  // Kept in a ref, so a new callback each render doesn't rebuild every card.
  const marked = useRef(onMarked);
  marked.current = onMarked;
  const { mark } = useMarkEpisodes();
  const today = useToday();

  const cards = useMemo<NowWatchingCardData[]>(() => {
    return watching.map((entry, i) => {
      const refs = (marks.data[i] ?? []).map((m) => ({
        seasonNumber: m.season_number,
        episodeNumber: m.episode_number,
      }));
      const view = nowWatchingCard(copies.data[i] ?? null, refs, today);
      const next = view.nextEpisode;
      return {
        ...view,
        entry,
        markNext:
          next && view.nextEpisodeAired
            ? () =>
                mark({
                  mediaId: entry.media_id,
                  entryId: entry.id,
                  episodes: [
                    { seasonNumber: next.seasonNumber, episodeNumber: next.episodeNumber },
                  ],
                  mode: 'next',
                }).then((change) => marked.current?.(change, entry))
            : null,
      };
    });
  }, [watching, copies.data, marks.data, mark, today]);

  return { cards, isLoading: copies.isLoading || marks.isLoading };
}
