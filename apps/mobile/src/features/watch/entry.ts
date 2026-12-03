import type { Tables } from '@/types/db';

export type MediaRow = Tables<'media'>;
export type WatchEntryRow = Tables<'watch_entries'>;

/**
 * A watch entry with its joined media row — the app's core list unit. `notes` are
 * the owner's Rating notes, kept in the owner-only watch_entry_notes table (0020).
 */
export interface EntryWithMedia extends WatchEntryRow {
  media: MediaRow;
  notes: string | null;
}
