import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';

import { COPY_MAX_AGE_HOURS, MediaSyncError } from '../media/syncMedia';
import { refreshCopy } from './refreshCopy';
import { useClient } from '../clientContext';
import type {
  CatalogueErrorKind,
  CatalogueRef,
} from '../../../../supabase/functions/sync-media/catalogue';
import { isFresh } from '../../../../supabase/functions/sync-media/freshness';
import type { MediaCopy } from '@watchline/domain';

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
  const clock = useRef(now);
  clock.current = now;

  useEffect(() => {
    const id = `${mediaType}:${tmdbId}`;
    if (!loaded || revalidated.current === id) return;
    if (isFresh(syncedAt, COPY_MAX_AGE_HOURS, clock.current())) return;
    revalidated.current = id;
    refreshCopy(client, qc, { mediaType, tmdbId }, hadCopy)
      .then((result) => setSyncError(result.error))
      .catch((e: unknown) => setSyncError(e instanceof MediaSyncError ? e.kind : 'failed'));
  }, [client, loaded, hadCopy, syncedAt, mediaType, tmdbId, qc]);

  return syncError;
}
