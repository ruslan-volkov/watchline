import { useQueries, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef } from 'react';
import { Alert } from 'react-native';

import { fetchProgress } from '@/features/episodes/api';
import { syncMedia } from '@/features/media/syncMedia';
import { type EntryChange, type EntryWithMedia, fetchMediaCopy } from './api';
import { type NowWatchingCardView, nowWatchingCard } from './nowWatchingCard';
import { entryErrorMessage } from './entryError';
import { justCompleted } from './justCompleted';
import { useMarkEpisodes } from './useMarkEpisodes';
import { useToday } from './useToday';
import { useWatchEntries } from './useWatchEntries';
import { watchKeys } from './watchKeys';

/** Each query's data, in order, and whether any is still loading the first time. Kept
 *  outside the hook so useQueries returns the same object until a result changes. */
function dataOf<T>(results: { data: T | undefined; isLoading: boolean }[]) {
  return { data: results.map((r) => r.data), isLoading: results.some((r) => r.isLoading) };
}

export interface NowWatchingCardData extends NowWatchingCardView {
  entry: EntryWithMedia;
  /** Marks the Next Episode. null when there is none, or it hasn't Aired. */
  markNext: (() => void) | null;
}

/**
 * The Series the user is Watching, each as a card worked out from Watchline's copy of
 * the Series and the user's Marks: Progress, the Next Episode, the Catch-up count, and
 * a `markNext` action for the Next Episode once it has Aired.
 *
 * The copies and Marks are read under the same keys as the detail screen's, so a Mark
 * made on one shows on the other. `onCompleted` is called when a `markNext` has just made
 * the Series Completed, so the screen can offer the Rating sheet.
 */
export function useNowWatching(
  onCompleted?: (change: EntryChange, entry: EntryWithMedia) => void,
): { cards: NowWatchingCardData[]; isLoading: boolean } {
  const { data: entries } = useWatchEntries();
  // Kept in a ref, so a new callback each render doesn't rebuild every card.
  const completed = useRef(onCompleted);
  completed.current = onCompleted;
  const qc = useQueryClient();
  const { mark } = useMarkEpisodes();
  const today = useToday();

  const tv = useMemo(
    () => (entries ?? []).filter((e) => e.media.media_type === 'tv' && !e.snoozed),
    [entries],
  );
  const watching = useMemo(() => tv.filter((e) => e.status === 'watching'), [tv]);

  const copies = useQueries({
    queries: watching.map((e) => ({
      queryKey: watchKeys.media('tv', e.media.tmdb_id),
      queryFn: () => fetchMediaCopy({ mediaType: 'tv', tmdbId: e.media.tmdb_id }),
    })),
    combine: dataOf,
  });
  const marks = useQueries({
    queries: watching.map((e) => ({
      queryKey: watchKeys.progress(e.id),
      queryFn: () => fetchProgress(e.id),
    })),
    combine: dataOf,
  });

  // A Series tracked before the copy existed has no Seasons in it yet: copy it once.
  // Keeping copies fresh after that is the detail screen's and the schedule's job.
  const syncing = useRef<Set<string>>(new Set());
  useEffect(() => {
    for (const e of watching) {
      if (e.media.synced_at !== null || syncing.current.has(e.media_id)) continue;
      syncing.current.add(e.media_id);
      syncMedia({ mediaId: e.media_id })
        .then((result) => {
          if (!result.refreshed) return;
          void qc.invalidateQueries({ queryKey: watchKeys.media('tv', e.media.tmdb_id) });
          void qc.invalidateQueries({ queryKey: watchKeys.entries() });
        })
        .catch(() => {});
    }
  }, [watching, qc]);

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
            ? () => {
                mark({
                  mediaId: entry.media_id,
                  entryId: entry.id,
                  episodes: [
                    { seasonNumber: next.seasonNumber, episodeNumber: next.episodeNumber },
                  ],
                  mode: 'next',
                }).then(
                  (change) => {
                    if (justCompleted(change)) completed.current?.(change, entry);
                  },
                  (e: unknown) => Alert.alert('Épisode non marqué', entryErrorMessage(e)),
                );
              }
            : null,
      };
    });
  }, [watching, copies.data, marks.data, mark, today]);

  return { cards, isLoading: copies.isLoading || marks.isLoading };
}
