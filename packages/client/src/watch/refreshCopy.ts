import type { QueryClient } from '@tanstack/react-query';

import type { Client } from '../createClient';
import { type MediaSync, mustRereadCopy, syncMedia } from '../media/syncMedia';
import type { CatalogueRef } from '../../../../supabase/functions/sync-media/catalogue';
import { watchKeys } from './watchKeys';

/**
 * Asks sync-media for a copy of the Media no older than COPY_MAX_AGE_HOURS, then has the
 * copy, the entries list (which embeds the Media row) and the Timeline read again when the
 * copy changed. `hadCopy` says whether a copy was already read (mustRereadCopy). Rejects
 * when sync-media fails.
 */
export async function refreshCopy(
  client: Client,
  qc: QueryClient,
  ref: CatalogueRef,
  hadCopy: boolean,
): Promise<MediaSync> {
  const { mediaType, tmdbId } = ref;
  const result = await syncMedia(client, { ref: { mediaType, tmdbId } });
  if (mustRereadCopy(hadCopy, result)) {
    void qc.invalidateQueries({ queryKey: watchKeys.media(mediaType, tmdbId) });
    void qc.invalidateQueries({ queryKey: watchKeys.entries() });
    void qc.invalidateQueries({ queryKey: watchKeys.timeline() });
  }
  return result;
}

/**
 * Refreshes, after a Track, the copy it used, without anyone waiting on it. A failure is
 * swallowed: the Watch Entry stays as it is and no alert shows.
 */
export async function refreshCopyInBackground(
  client: Client,
  qc: QueryClient,
  ref: CatalogueRef,
): Promise<void> {
  await refreshCopy(client, qc, ref, true).then(
    () => undefined,
    () => undefined,
  );
}
