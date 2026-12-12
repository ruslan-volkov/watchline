import type { Tables } from '../db';

export type MediaRow = Tables<'media'>;
export type WatchEntryRow = Tables<'watch_entries'>;

export interface EntryWithMedia extends WatchEntryRow {
  media: MediaRow;
  notes: string | null;
}
