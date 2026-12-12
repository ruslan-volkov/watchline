import type { WatchStatus } from '../media/types';

export type CascadeUndo = { remove: true } | { remove: false; restore: WatchStatus | null };

export function cascadeUndo(previousStatus: WatchStatus | null): CascadeUndo {
  if (previousStatus === null) return { remove: true };
  return { remove: false, restore: previousStatus === 'completed' ? null : previousStatus };
}
