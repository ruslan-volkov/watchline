import type { CatalogueRef } from '../../../supabase/functions/sync-media/catalogue';
import { supabase } from '@/lib/supabase';
import type { WatchStatus } from '@/media/types';
import type { Tables } from '@/types/db';
import type { MediaCopy } from './mediaCopy';
import { toEntryError } from './entryError';
import type { MarkRef } from './seriesProgress';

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

/** The entry fields update_entry (0028) edits: Rating, notes and Paused. A Status only
 *  moves through setStatus, trackMedia, markEpisodes and unmarkEpisodes. */
export type EntryPatch = Partial<Pick<EntryWithMedia, 'rating' | 'notes' | 'snoozed'>>;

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

/** A Mark as the database stores it. */
export type MarkRow = Tables<'episode_progress'>;

/** What a Status-moving action returns (0025, 0028): the entry after it, its Marks, and the
 *  Status before it (null when the action created the entry). */
export interface EntryChange {
  entry: WatchEntryRow;
  marks: MarkRow[];
  previousStatus: WatchStatus | null;
}

interface RawEntryChange {
  entry: WatchEntryRow;
  marks: MarkRow[];
  previous_status: WatchStatus | null;
}

function toEntryChange(data: unknown): EntryChange {
  const raw = data as RawEntryChange;
  return { entry: raw.entry, marks: raw.marks, previousStatus: raw.previous_status };
}

async function changeMarks(
  fn: 'mark_episodes' | 'unmark_episodes',
  mediaId: string,
  episodes: MarkRef[],
): Promise<EntryChange> {
  const { data, error } = await supabase.rpc(fn, {
    p_media_id: mediaId,
    p_episodes: episodes.map((e) => ({
      season_number: e.seasonNumber,
      episode_number: e.episodeNumber,
    })),
  });
  if (error) throw toEntryError(error);
  return toEntryChange(data);
}

async function changeStatus(
  fn: 'set_status' | 'track_media',
  mediaId: string,
  status: WatchStatus,
): Promise<EntryChange> {
  const { data, error } = await supabase.rpc(fn, { p_media_id: mediaId, p_status: status });
  if (error) throw toEntryError(error);
  return toEntryChange(data);
}

/**
 * Sets a Status by hand, in one transaction, creating its Watch Entry if needed. Completed
 * on a Series Marks every Episode not yet Marked. Throws an EntryError when the database
 * refuses (not_synced, not_all_aired), and saves nothing then.
 */
export function setStatus(mediaId: string, status: WatchStatus): Promise<EntryChange> {
  return changeStatus('set_status', mediaId, status);
}

/** Adds a Media at a Status, as setStatus would. A Media already tracked comes back as it
 *  is: its Status, dates and Marks are kept, and `previousStatus` is its own Status. */
export function trackMedia(mediaId: string, status: WatchStatus): Promise<EntryChange> {
  return changeStatus('track_media', mediaId, status);
}

/**
 * Marks Episodes of a Series and moves its Status, in one database transaction. Tracks the
 * Series as Watching when it isn't yet. Throws a EntryError when the database refuses
 * (not_synced, not_in_catalogue, not_aired), and saves nothing then.
 */
export function markEpisodes(mediaId: string, episodes: MarkRef[]): Promise<EntryChange> {
  return changeMarks('mark_episodes', mediaId, episodes);
}

/** Takes back Marks and moves the Status, in one transaction. EntryError entry_not_found
 *  when the Media isn't tracked. */
export function unmarkEpisodes(mediaId: string, episodes: MarkRef[]): Promise<EntryChange> {
  return changeMarks('unmark_episodes', mediaId, episodes);
}

/** Removes a Media: erases the user's Watch Entry with its Marks and notes. Nothing
 *  happens when the Media isn't tracked. */
export async function removeEntry(mediaId: string): Promise<void> {
  const { error } = await supabase.rpc('remove_entry', { p_media_id: mediaId });
  if (error) throw error;
}

const COPY_SELECT =
  '*, seasons(season_number, name, is_special, episodes(episode_number, title, air_date))';

interface PostgrestCopyRow extends MediaRow {
  seasons: {
    season_number: number;
    name: string;
    is_special: boolean;
    episodes: { episode_number: number; title: string; air_date: string | null }[];
  }[];
}

/** The copy of one Media (with its Seasons and Episodes, in order), or null if never synced. */
export async function fetchMediaCopy(ref: CatalogueRef): Promise<MediaCopy | null> {
  const { data, error } = await supabase
    .from('media')
    .select(COPY_SELECT)
    .eq('tmdb_id', ref.tmdbId)
    .eq('media_type', ref.mediaType)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const row = data as unknown as PostgrestCopyRow;
  return {
    id: row.id,
    tmdbId: row.tmdb_id,
    mediaType: row.media_type,
    title: row.title,
    posterPath: row.poster_path,
    backdropPath: row.backdrop_path,
    releaseDate: row.release_date,
    run: row.run,
    syncedAt: row.synced_at,
    seasons: row.seasons
      .map((s) => ({
        seasonNumber: s.season_number,
        name: s.name,
        isSpecial: s.is_special,
        episodes: s.episodes
          .map((e) => ({
            seasonNumber: s.season_number,
            episodeNumber: e.episode_number,
            title: e.title,
            airDate: e.air_date,
          }))
          .sort((a, b) => a.episodeNumber - b.episodeNumber),
      }))
      .sort((a, b) => a.seasonNumber - b.seasonNumber),
  };
}
