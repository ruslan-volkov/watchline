import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import type { SeasonInfo } from '@/media/types';
import { updateEntry } from '@/features/watch/api';
import { watchKeys } from '@/features/watch/watchKeys';
import { track } from '@/lib/analytics';
import { fetchProgress, markEpisodes, unmarkEpisodes } from './api';
import { episodeKey, orderEpisodes, type EpisodeRef } from './cascade';

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Episode watched-state for one entry, plus mark/unmark that keep the parent
 * entry's status in sync (all episodes watched -> completed, else watching).
 */
export function useEpisodeProgress(entryId: string | undefined, seasons: SeasonInfo[]) {
  const qc = useQueryClient();

  const query = useQuery({
    queryKey: watchKeys.progress(entryId ?? 'none'),
    queryFn: () => fetchProgress(entryId as string),
    enabled: !!entryId,
  });

  const watchedKeys = useMemo(() => {
    const set = new Set<string>();
    for (const row of query.data ?? []) {
      set.add(episodeKey(row.season_number, row.episode_number));
    }
    return set;
  }, [query.data]);

  const totalCount = useMemo(() => orderEpisodes(seasons).length, [seasons]);
  const watchedCount = watchedKeys.size;

  // The entry's Status, its Progress and Home's Progress across entries all move.
  const invalidate = () => qc.invalidateQueries({ queryKey: watchKeys.all });

  /** Sync parent entry status from a projected watched count. */
  const syncStatus = async (id: string, projectedWatched: number) => {
    if (totalCount === 0) return;
    if (projectedWatched >= totalCount) {
      await updateEntry({ entryId: id, patch: { status: 'completed', finished_at: today() } });
    } else if (projectedWatched > 0) {
      await updateEntry({
        entryId: id,
        patch: { status: 'watching', started_at: today(), finished_at: null },
      });
    }
  };

  // `forEntryId` lets a caller act on an entry it just created, before the
  // entries query has refetched and bound `entryId` here.
  interface Vars {
    episodes: EpisodeRef[];
    forEntryId?: string;
  }

  const mark = useMutation({
    mutationFn: async ({ episodes, forEntryId }: Vars) => {
      const id = forEntryId ?? entryId;
      if (!id) return;
      await markEpisodes(id, episodes);
      await syncStatus(id, watchedCount + episodes.length);
    },
    onSuccess: (_data, vars) => {
      // Several episodes at once means the row tapped cascaded over the ones
      // before it; a single one was ticked by hand.
      track('episode_marked', {
        mode: vars.episodes.length > 1 ? 'cascade' : 'manual',
        count: vars.episodes.length,
        completed_entry: totalCount > 0 && watchedCount + vars.episodes.length >= totalCount,
      });
      invalidate();
    },
  });

  const unmark = useMutation({
    mutationFn: async ({ episodes, forEntryId }: Vars) => {
      const id = forEntryId ?? entryId;
      if (!id) return;
      await unmarkEpisodes(id, episodes);
      await syncStatus(id, Math.max(0, watchedCount - episodes.length));
    },
    onSuccess: (_data, vars) => {
      track('episode_unmarked', { count: vars.episodes.length });
      invalidate();
    },
  });

  return {
    isLoading: query.isLoading,
    watchedKeys,
    watchedCount,
    totalCount,
    isWatched: (season: number, episode: number) => watchedKeys.has(episodeKey(season, episode)),
    mark: (episodes: EpisodeRef[], forEntryId?: string) =>
      mark.mutateAsync({ episodes, forEntryId }),
    unmark: (episodes: EpisodeRef[], forEntryId?: string) =>
      unmark.mutateAsync({ episodes, forEntryId }),
  };
}
