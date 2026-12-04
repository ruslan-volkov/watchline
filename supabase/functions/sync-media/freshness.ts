// When a copy is fresh enough to use as it is. Shared by sync.ts, which skips the Catalogue
// for a fresh copy, and the app (packages/client/src/watch/useRevalidateCopy.ts), which only asks
// sync-media to refresh a stale one. No imports, so both runtimes can load it.

/**
 * Whether a copy synced at `syncedAt` is younger than `maxAgeHours` at `now`. A row from
 * before the copy existed (syncedAt null) is infinitely old.
 */
export function isFresh(syncedAt: string | null, maxAgeHours: number, now: Date): boolean {
  return syncedAt !== null && now.getTime() - new Date(syncedAt).getTime() < maxAgeHours * 3600_000;
}
