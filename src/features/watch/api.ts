import { type CatalogueRef, syncMedia } from '@/features/media/syncMedia';
import { supabase } from '@/lib/supabase';
import type { MediaSummary, WatchStatus } from '@/media/types';
import type { Tables } from '@/types/db';
import type { MediaCopy } from './mediaCopy';
import { toMarkError } from './markError';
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

interface AddParams {
  userId: string;
  summary: MediaSummary;
  status: WatchStatus;
}

/**
 * Add (or move) a title to the user's list at the chosen status. The Media is synced
 * into the server-side copy first; when that fails, no entry is created.
 */
export async function addEntry({ userId, summary, status }: AddParams): Promise<EntryWithMedia> {
  const { mediaId } = await syncMedia({
    ref: { mediaType: summary.mediaType, tmdbId: summary.tmdbId },
  });
  const today = new Date().toISOString().slice(0, 10);
  const { data, error } = await supabase
    .from('watch_entries')
    .upsert(
      {
        user_id: userId,
        media_id: mediaId,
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

/** A Mark as the database stores it. */
export type MarkRow = Tables<'episode_progress'>;

/** What a Status-moving action returns (0025): the entry after it, its Marks, and the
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
  if (error) throw toMarkError(error);
  const raw = data as unknown as RawEntryChange;
  return { entry: raw.entry, marks: raw.marks, previousStatus: raw.previous_status };
}

/**
 * Marks Episodes of a Series and moves its Status, in one database transaction. Tracks the
 * Series as Watching when it isn't yet. Throws a MarkError when the database refuses
 * (not_synced, not_in_catalogue, not_aired), and saves nothing then.
 */
export function markEpisodes(mediaId: string, episodes: MarkRef[]): Promise<EntryChange> {
  return changeMarks('mark_episodes', mediaId, episodes);
}

/** Takes back Marks and moves the Status, in one transaction. MarkError entry_not_found
 *  when the Media isn't tracked. */
export function unmarkEpisodes(mediaId: string, episodes: MarkRef[]): Promise<EntryChange> {
  return changeMarks('unmark_episodes', mediaId, episodes);
}

export async function deleteEntry(entryId: string): Promise<void> {
  const { error } = await supabase.from('watch_entries').delete().eq('id', entryId);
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
