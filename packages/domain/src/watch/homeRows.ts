import type { EntryWithMedia } from './entry';

/** Home has something to show: Dropped entries alone don't count (docs/adr/0003). */
export function hasHomeContent(entries: readonly EntryWithMedia[]): boolean {
  return entries.some((e) => e.status !== 'dropped');
}
