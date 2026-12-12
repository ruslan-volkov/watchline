import type { QueryClient } from '@tanstack/react-query';

import type { Client } from '../createClient';
import { type MediaSync, mustRereadCopy, syncMedia } from '../media/syncMedia';
import type { CatalogueRef } from '../../../../supabase/functions/sync-media/catalogue';
import { watchKeys } from './watchKeys';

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
