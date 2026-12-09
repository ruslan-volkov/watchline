import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';

import { COPY_MAX_AGE_HOURS, MediaSyncError, mustRereadCopy, syncMedia } from '../media/syncMedia';
import { watchKeys } from './watchKeys';
import { useClient } from '../clientContext';
import type {
  CatalogueErrorKind,
  CatalogueRef,
} from '../../../../supabase/functions/sync-media/catalogue';
import { isFresh } from '../../../../supabase/functions/sync-media/freshness';
import type { MediaCopy } from '@watchline/domain';

/**
 * Stale-while-revalidate for one Media's copy, once per Media per mount. When the stored
 * copy (`copy`: undefined while it is being read, null when there is none) is missing or
 * more than COPY_MAX_AGE_HOURS old at `now`, it asks sync-media to refresh it in the
 * background, and has the new copy read once it lands. Returns why the last refresh
 * failed, if it did; the stored copy stays on screen.
 */
export function useRevalidateCopy(
  ref: CatalogueRef,
  copy: MediaCopy | null | undefined,
  now: () => Date = () => new Date(),
): CatalogueErrorKind | 'failed' | null {
  const client = useClient();
  const qc = useQueryClient();
  const { mediaType, tmdbId } = ref;
  const [syncError, setSyncError] = useState<CatalogueErrorKind | 'failed' | null>(null);
  const revalidated = useRef<string | null>(null);

  const loaded = copy !== undefined;
  const syncedAt = copy?.syncedAt ?? null;
  const hadCopy = copy != null;
  // Kept in a ref, so a new clock each render doesn't run the effect again.
  const clock = useRef(now);
  clock.current = now;

  useEffect(() => {
    const id = `${mediaType}:${tmdbId}`;
    if (!loaded || revalidated.current === id) return;
    if (isFresh(syncedAt, COPY_MAX_AGE_HOURS, clock.current())) return;
    revalidated.current = id;
    syncMedia(client, { ref: { mediaType, tmdbId } })
      .then((result) => {
        setSyncError(result.error);
        if (mustRereadCopy(hadCopy, result)) {
          // The entries list embeds the Media row too.
          void qc.invalidateQueries({ queryKey: watchKeys.media(mediaType, tmdbId) });
          void qc.invalidateQueries({ queryKey: watchKeys.entries() });
          void qc.invalidateQueries({ queryKey: watchKeys.timeline() });
        }
      })
      .catch((e: unknown) => setSyncError(e instanceof MediaSyncError ? e.kind : 'failed'));
  }, [client, loaded, hadCopy, syncedAt, mediaType, tmdbId, qc]);

  return syncError;
}
