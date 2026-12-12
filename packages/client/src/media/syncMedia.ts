import { FunctionsHttpError } from '@supabase/supabase-js';
import type { MediaRow } from '@watchline/domain';

import type { Client } from '../createClient';
import type {
  CatalogueErrorKind,
  CatalogueRef,
} from '../../../../supabase/functions/sync-media/catalogue';

export interface MediaSync {
  mediaId: string;
  syncedAt: string | null;
  refreshed: boolean;
  /** Set when a refresh failed but an older copy was returned. */
  error: CatalogueErrorKind | null;
  media: MediaRow;
}

export class MediaSyncError extends Error {
  constructor(readonly kind: CatalogueErrorKind | 'failed') {
    super(`sync-media: ${kind}`);
    this.name = 'MediaSyncError';
  }
}

/**
 * Whether the copy must be read again after sync-media answered. Not only when it refreshed
 * the copy: when there was none, another device may have synced it a moment before, and
 * sync-media then answers `refreshed: false` about a copy this one has never read.
 */
export function mustRereadCopy(hadCopy: boolean, result: MediaSync): boolean {
  return result.refreshed || !hadCopy;
}

export const COPY_MAX_AGE_HOURS = 24;

export type CopyFreshness = { maxAgeHours: number } | { anyCopy: true };

export async function syncMedia(
  client: Client,
  target: { ref: CatalogueRef } | { mediaId: string },
  freshness: CopyFreshness = { maxAgeHours: COPY_MAX_AGE_HOURS },
): Promise<MediaSync> {
  const { data, error } = await client.functions.invoke<MediaSync>('sync-media', {
    body: { ...target, ...freshness },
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
