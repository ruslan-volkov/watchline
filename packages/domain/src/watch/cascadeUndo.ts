import type { WatchStatus } from '../media/types';

/**
 * What Undo does after a Cascade, from the Status the entry had before it: Remove the entry
 * the Cascade created, or Unmark the Cascade's Episodes and then set `restore` back when
 * the Unmark left another Status. See docs/adr/0002-cascade-undo-on-a-completed-series.md.
 */
export type CascadeUndo = { remove: true } | { remove: false; restore: WatchStatus | null };

export function cascadeUndo(previousStatus: WatchStatus | null): CascadeUndo {
  if (previousStatus === null) return { remove: true };
  return { remove: false, restore: previousStatus === 'completed' ? null : previousStatus };
}
