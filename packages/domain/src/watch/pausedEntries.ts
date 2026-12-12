import type { EntryWithMedia } from './entry';

export function pausedEntries(entries: readonly EntryWithMedia[]): EntryWithMedia[] {
  return entries.filter((e) => e.paused && e.status !== 'dropped');
}
