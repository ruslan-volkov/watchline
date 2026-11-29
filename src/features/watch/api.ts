import { supabase } from '@/lib/supabase';
import type { MediaSummary, WatchStatus } from '@/media/types';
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

const ENTRY_SELECT = '*, media(*), watch_entry_notes(notes)';

/** The raw PostgREST row for ENTRY_SELECT: the entry with its embedded media and notes rows. */
type PostgrestEntryRow = WatchEntryRow & {
  media: MediaRow;
  watch_entry_notes: { notes: string | null } | null;
};

function toEntry({ watch_entry_notes, ...entry }: PostgrestEntryRow): EntryWithMedia {
  return { ...entry, notes: watch_entry_notes?.notes ?? null };
}

/** All of a user's entries (with media), newest first. */
export async function fetchEntries(userId: string): Promise<EntryWithMedia[]> {
  const { data, error } = await supabase
    .from('watch_entries')
    .select(ENTRY_SELECT)
    .eq('user_id', userId)
    .order('updated_at', { ascending: false });
  if (error) throw error;
  return ((data ?? []) as PostgrestEntryRow[]).map(toEntry);
}

/**
 * Ensure the shared media cache row exists, returning it. Inserts if absent and
 * does nothing if already present — media has INSERT/SELECT policies but no
 * UPDATE policy (it's a cache), so an on-conflict UPDATE would be blocked by RLS.
 */
export async function ensureMedia(summary: MediaSummary): Promise<MediaRow> {
  const { error: insertError } = await supabase.from('media').upsert(
    {
      tmdb_id: summary.tmdbId,
      media_type: summary.mediaType,
      title: summary.title,
      poster_path: summary.posterPath,
      backdrop_path: summary.backdropPath ?? null,
      release_date: summary.releaseDate,
    },
    { onConflict: 'tmdb_id,media_type', ignoreDuplicates: true },
  );
  if (insertError) throw insertError;

  const { data, error } = await supabase
    .from('media')
    .select()
    .eq('tmdb_id', summary.tmdbId)
    .eq('media_type', summary.mediaType)
    .single();
  if (error) throw error;
  return data;
}

interface AddParams {
  userId: string;
  summary: MediaSummary;
  status: WatchStatus;
}

/** Add (or move) a title to the user's list at the chosen status. */
export async function addEntry({ userId, summary, status }: AddParams): Promise<EntryWithMedia> {
  const media = await ensureMedia(summary);
  const today = new Date().toISOString().slice(0, 10);
  const { data, error } = await supabase
    .from('watch_entries')
    .upsert(
      {
        user_id: userId,
        media_id: media.id,
        status,
        started_at: status === 'watching' ? today : null,
        finished_at: status === 'completed' ? today : null,
      },
      { onConflict: 'user_id,media_id' },
    )
    .select(ENTRY_SELECT)
    .single();
  if (error) throw error;
  return toEntry(data as PostgrestEntryRow);
}

/** The entry fields a user can edit; update_entry (0021) reads exactly these keys. */
export type EntryPatch = Partial<
  Pick<EntryWithMedia, 'status' | 'rating' | 'notes' | 'started_at' | 'finished_at' | 'snoozed'>
>;

interface UpdateParams {
  entryId: string;
  patch: EntryPatch;
}

/** One update_entry call (0021), so a Rating and its notes save together or not at all. */
export async function updateEntry({ entryId, patch }: UpdateParams): Promise<EntryWithMedia> {
  const { error: updateError } = await supabase.rpc('update_entry', {
    p_entry_id: entryId,
    p_patch: patch,
  });
  if (updateError) throw updateError;
  const { data, error } = await supabase
    .from('watch_entries')
    .select(ENTRY_SELECT)
    .eq('id', entryId)
    .single();
  if (error) throw error;
  return toEntry(data as PostgrestEntryRow);
}

export async function deleteEntry(entryId: string): Promise<void> {
  const { error } = await supabase.from('watch_entries').delete().eq('id', entryId);
  if (error) throw error;
}
