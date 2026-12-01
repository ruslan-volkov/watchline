import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';

import { fetchProgress } from '@/features/episodes/api';
import {
  COPY_MAX_AGE_HOURS,
  type CatalogueRef,
  MediaSyncError,
  type SyncErrorKind,
  syncMedia,
} from '@/features/media/syncMedia';
import { fetchMediaCopy } from './api';
import { seriesProgress } from './seriesProgress';
import { useWatchEntries } from './useWatchEntries';
import { watchKeys } from './watchKeys';

/**
 * Today on the device, YYYY-MM-DD: the same day the screens' date labels use. #62 moves
 * this to the profile's timezone along with the Mark dates.
 */
function deviceToday(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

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

  const marks = marksQuery.data;
  const progress = useMemo(() => {
    if (copy?.mediaType !== 'tv') return null;
    const refs = (marks ?? []).map((m) => ({
      seasonNumber: m.season_number,
      episodeNumber: m.episode_number,
    }));
    return seriesProgress(copy, refs, deviceToday());
  }, [copy, marks]);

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
  };
}
