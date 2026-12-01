import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { fetchProgress } from '@/features/episodes/api';
import type { MarkMode } from '@/lib/analytics';
import {
  COPY_MAX_AGE_HOURS,
  type CatalogueRef,
  MediaSyncError,
  type SyncErrorKind,
  syncMedia,
} from '@/features/media/syncMedia';
import type { WatchStatus } from '@/media/types';
import { fetchMediaCopy } from './api';
import { EntryError } from './entryError';
import { type MarkRef, seriesProgress } from './seriesProgress';
import { useMarkEpisodes } from './useMarkEpisodes';
import { useTrack } from './useTrack';
import { useToday } from './useToday';
import { useWatchEntries } from './useWatchEntries';
import { watchKeys } from './watchKeys';

const isStale = (syncedAt: string | null) =>
  syncedAt === null || Date.now() - new Date(syncedAt).getTime() >= COPY_MAX_AGE_HOURS * 3600_000;

/**
 * Everything a screen needs about one Media: Watchline's copy of it, the user's Watch
 * Entry, and, for a Series, its Progress against the copy.
 *
 * Opening it shows the stored copy straight away. When there is none yet, or it is more
 * than a day old, it asks sync-media to refresh it in the background and shows the new
 * copy once it lands; a failed refresh leaves the stored copy on screen.
 */
export function useMedia(ref: CatalogueRef) {
  const qc = useQueryClient();
  const { mediaType, tmdbId } = ref;
  const copyKey = watchKeys.media(mediaType, tmdbId);

  const copyQuery = useQuery({
    queryKey: copyKey,
    queryFn: () => fetchMediaCopy({ mediaType, tmdbId }),
  });
  const copy = copyQuery.data ?? null;

  const { data: entries } = useWatchEntries();
  const entry =
    entries?.find((e) => e.media.tmdb_id === tmdbId && e.media.media_type === mediaType) ?? null;

  const marksQuery = useQuery({
    queryKey: watchKeys.progress(entry?.id ?? 'none'),
    queryFn: () => fetchProgress(entry?.id as string),
    enabled: !!entry,
  });

  // Stale-while-revalidate, once per Media per mount.
  const [syncError, setSyncError] = useState<SyncErrorKind | 'failed' | null>(null);
  const revalidated = useRef<string | null>(null);
  const loaded = copyQuery.isSuccess;
  const stale = loaded && (copy === null || isStale(copy.syncedAt));
  useEffect(() => {
    const id = `${mediaType}:${tmdbId}`;
    if (!stale || revalidated.current === id) return;
    revalidated.current = id;
    syncMedia({ ref: { mediaType, tmdbId } })
      .then((result) => {
        setSyncError(result.error);
        if (result.refreshed) {
          // The entries list embeds the Media row too.
          void qc.invalidateQueries({ queryKey: watchKeys.media(mediaType, tmdbId) });
          void qc.invalidateQueries({ queryKey: watchKeys.entries() });
        }
      })
      .catch((e: unknown) => setSyncError(e instanceof MediaSyncError ? e.kind : 'failed'));
  }, [stale, mediaType, tmdbId, qc]);

  const today = useToday();
  const marks = marksQuery.data;
  const markRefs = useMemo<MarkRef[]>(
    () =>
      (marks ?? []).map((m) => ({
        seasonNumber: m.season_number,
        episodeNumber: m.episode_number,
      })),
    [marks],
  );
  const progress = useMemo(
    () => (copy?.mediaType === 'tv' ? seriesProgress(copy, markRefs, today) : null),
    [copy, markRefs, today],
  );
  const markedKeys = useMemo(
    () => new Set(markRefs.map((m) => `${m.seasonNumber}-${m.episodeNumber}`)),
    [markRefs],
  );

  const actions = useMarkEpisodes();
  const mediaId = copy?.id ?? null;
  const entryId = entry?.id ?? null;
  const mark = useCallback(
    (episodes: MarkRef[], mode: MarkMode = 'manual') =>
      mediaId
        ? actions.mark({ mediaId, entryId, episodes, mode })
        : Promise.reject(new EntryError('not_synced', [])),
    [actions, mediaId, entryId],
  );
  const unmark = useCallback(
    (episodes: MarkRef[]) =>
      mediaId
        ? actions.unmark({ mediaId, entryId, episodes })
        : Promise.reject(new EntryError('not_synced', [])),
    [actions, mediaId, entryId],
  );

  const statusActions = useTrack('media_detail');
  const setStatus = useCallback(
    async (status: WatchStatus) => {
      // Tracking a Media that has no copy yet syncs it first.
      const id = mediaId ?? (await syncMedia({ ref: { mediaType, tmdbId } })).mediaId;
      return statusActions.setStatus({ mediaId: id, status });
    },
    [statusActions, mediaId, mediaType, tmdbId],
  );

  return {
    /** The stored copy; null until synced once. */
    copy,
    /** The user's Watch Entry, or null when the Media isn't tracked. */
    entry,
    /** A Series' Progress against the copy; null for a Movie or before the copy exists. */
    progress,
    /** The copy is being read, or synced for the first time. */
    isLoading: copyQuery.isLoading || (loaded && copy === null && syncError === null),
    /** Why the last refresh failed; the stored copy, if any, is still shown. */
    syncError,
    /** Whether an Episode is Marked, Specials and Episodes the copy no longer lists included. */
    isMarked: (ref: MarkRef) => markedKeys.has(`${ref.seasonNumber}-${ref.episodeNumber}`),
    /**
     * Marks Episodes; on an untracked Series this tracks it as Watching. The ticks move at
     * once, the Status once the server answers. Rejects with a EntryError if refused, after
     * rolling the ticks back. `mode` only tags analytics: a Cascade, or a tick by hand.
     */
    mark,
    /** Takes back Marks, the same way. */
    unmark,
    /**
     * Sets the Status by hand, tracking the Media if needed; Completed on a Series Marks
     * every Episode not yet Marked. Shown once the server answers. Resolves to the
     * EntryChange; rejects with an EntryError (not_all_aired, not_synced) when refused.
     */
    setStatus,
  };
}
