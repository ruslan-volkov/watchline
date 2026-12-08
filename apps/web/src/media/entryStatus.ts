import type { WatchStatus } from '@watchline/domain';

/**
 * The Status the page shows: the one the User just picked while it is being saved, then the
 * saved one. A change the database refuses therefore rolls back as soon as it settles.
 */
export function shownStatus(
  saved: WatchStatus | null,
  pending: WatchStatus | null,
): WatchStatus | null {
  return pending ?? saved;
}
