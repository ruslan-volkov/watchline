import { useQueries, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef } from 'react';

import { fetchProgress } from '../episodes/api';
import { syncMedia } from '../media/syncMedia';
import { fetchMediaCopy } from './api';
import { watchKeys } from './watchKeys';
import { useClient, useLanguage } from '../clientContext';
import { useWatchEntries } from './useWatchEntries';

/** Each query's data, in order, and whether any is still loading the first time. Kept
 *  outside the hook so useQueries returns the same object until a result changes. */
function dataOf<T>(results: { data: T | undefined; isLoading: boolean }[]) {
  return { data: results.map((r) => r.data), isLoading: results.some((r) => r.isLoading) };
}

/**
 * The Series the user is Watching, with Ostensibly's copy of each and the user's Marks on
 * it, in the same order. The copies and Marks are read under the same keys as the detail
 * screen's, so they are in the cache for a Mark to move the Timeline before the server
 * replies (useMarkEpisodes).
 *
 * A Series tracked before the copy existed has no Seasons in it yet: it is copied once,
 * here. Keeping copies fresh after that is the detail screen's and the schedule's job.
 */
export function useWatchingSeries() {
  const client = useClient();
  const language = useLanguage();
  const { data: entries } = useWatchEntries();
  const qc = useQueryClient();

  const watching = useMemo(
    () =>
      (entries ?? []).filter(
        (e) => e.media.media_type === 'tv' && !e.paused && e.status === 'watching',
      ),
    [entries],
  );

  const copies = useQueries({
    queries: watching.map((e) => ({
      queryKey: watchKeys.media('tv', e.media.tmdb_id),
      queryFn: () => fetchMediaCopy(client, { mediaType: 'tv', tmdbId: e.media.tmdb_id }, language),
    })),
    combine: dataOf,
  });
  const marks = useQueries({
    queries: watching.map((e) => ({
      queryKey: watchKeys.progress(e.id),
      queryFn: () => fetchProgress(client, e.id),
    })),
    combine: dataOf,
  });

  const syncing = useRef<Set<string>>(new Set());
  useEffect(() => {
    for (const e of watching) {
      if (e.media.synced_at !== null || syncing.current.has(e.media_id)) continue;
      syncing.current.add(e.media_id);
      syncMedia(client, { mediaId: e.media_id })
        .then((result) => {
          if (!result.refreshed) return;
          void qc.invalidateQueries({ queryKey: watchKeys.media('tv', e.media.tmdb_id) });
          void qc.invalidateQueries({ queryKey: watchKeys.entries() });
          void qc.invalidateQueries({ queryKey: watchKeys.timeline() });
        })
        .catch(() => {});
    }
  }, [client, watching, qc]);

  return { watching, copies, marks };
}
