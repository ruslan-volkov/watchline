import type { WatchStatus } from '../media/types';

interface StatusChange {
  previousStatus: WatchStatus | null;
  entry: { status: WatchStatus };
}

/** Whether a change has just made the entry Completed: the moment to offer the Rating sheet. */
export function justCompleted(change: StatusChange): boolean {
  return change.previousStatus !== 'completed' && change.entry.status === 'completed';
}
