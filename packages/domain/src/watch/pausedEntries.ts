import type { EntryWithMedia } from './entry';

/** The « En pause » list: Paused entries, except Dropped ones (docs/adr/0003). */
export function pausedEntries(entries: readonly EntryWithMedia[]): EntryWithMedia[] {
  return entries.filter((e) => e.snoozed && e.status !== 'dropped');
}
