import { FunctionsHttpError } from '@supabase/supabase-js';

import { supabase } from '@/lib/supabase';
import type { MediaType } from '@/media/types';

/** How the Catalogue identifies a Media (sync-media's `ref`). */
export interface CatalogueRef {
  mediaType: MediaType;
  tmdbId: number;
}

/** Why the Catalogue couldn't refresh a Media. */
export type SyncErrorKind = 'not_found' | 'unavailable';

/** What sync-media answers: the copy to use, and whether it was just refreshed. */
export interface MediaSync {
  mediaId: string;
  syncedAt: string | null;
  refreshed: boolean;
  /** Set when a refresh failed but an older copy was returned. */
  error: SyncErrorKind | null;
}

/** sync-media found no copy to fall back on: the Media can't be tracked right now. */
export class MediaSyncError extends Error {
  constructor(readonly kind: SyncErrorKind | 'failed') {
    super(`sync-media: ${kind}`);
    this.name = 'MediaSyncError';
  }
}

/** A copy younger than this is used as it is. */
export const COPY_MAX_AGE_HOURS = 24;

/**
 * Makes sure the server-side copy of a Media exists and is no older than `maxAgeHours`.
 * The app never writes `media` itself (0023): this is the only way a Media gets there.
 */
export async function syncMedia(
  target: { ref: CatalogueRef } | { mediaId: string },
  maxAgeHours = COPY_MAX_AGE_HOURS,
): Promise<MediaSync> {
  const { data, error } = await supabase.functions.invoke<MediaSync>('sync-media', {
    body: { ...target, maxAgeHours },
  });
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const body = await (error.context as Response).json().catch(() => null);
      if (body?.error === 'not_found' || body?.error === 'unavailable') {
        throw new MediaSyncError(body.error);
      }
    }
    throw error;
  }
  if (!data) throw new MediaSyncError('failed');
  return data;
}
