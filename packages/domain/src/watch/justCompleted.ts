import type { WatchStatus } from '../media/types';

interface StatusChange {
  previousStatus: WatchStatus | null;
  entry: { status: WatchStatus };
}

export function justCompleted(change: StatusChange): boolean {
  return change.previousStatus !== 'completed' && change.entry.status === 'completed';
}
