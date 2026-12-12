import type { WatchStatus } from '@watchline/domain';

export function shownStatus(
  saved: WatchStatus | null,
  pending: WatchStatus | null,
): WatchStatus | null {
  return pending ?? saved;
}
