import type { WatchEntryRow } from './entry';

const PAUSABLE: readonly WatchEntryRow['status'][] = ['watching', 'plan_to_watch'];

export function canPause(entry: Pick<WatchEntryRow, 'status' | 'paused'>): boolean {
  return entry.paused || PAUSABLE.includes(entry.status);
}
