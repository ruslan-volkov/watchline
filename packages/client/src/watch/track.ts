import type { EntryWithMedia, MediaRow, WatchEntryRow, WatchStatus } from '@watchline/domain';

import { isFresh } from '../../../../supabase/functions/sync-media/freshness';
import { COPY_MAX_AGE_HOURS, type CopyFreshness, type MediaSync } from '../media/syncMedia';

/**
 * How fresh a copy a Track at `status` needs. Completed Marks every Aired Episode of a
 * Series, so it waits for a copy no older than COPY_MAX_AGE_HOURS; any other Status uses
 * whatever copy exists.
 */
export function copyFreshnessFor(status: WatchStatus): CopyFreshness {
  return status === 'completed' ? { maxAgeHours: COPY_MAX_AGE_HOURS } : { anyCopy: true };
}

export function needsBackgroundRefresh(sync: MediaSync, now: Date): boolean {
  if (sync.refreshed || sync.error !== null) return false;
  return !isFresh(sync.media.synced_at, COPY_MAX_AGE_HOURS, now);
}

export function withEntry(
  list: EntryWithMedia[] | undefined,
  entry: WatchEntryRow,
  media: MediaRow | undefined,
): EntryWithMedia[] | undefined {
  if (!list) return list;
  const held = list.find((e) => e.id === entry.id);
  let folded: EntryWithMedia;
  if (held) folded = { ...held, ...entry, media: media ?? held.media };
  else if (media) folded = { ...entry, media, notes: null };
  else return list;
  return [...list.filter((e) => e.id !== entry.id), folded].sort(
    (a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at),
  );
}
