import type { CatalogueRef } from '../../../../supabase/functions/sync-media/catalogue';
import type { Client } from '../createClient';
import { READ_PAGE_SIZE, readInPages } from '../readInPages';
import {
  type Enums,
  type EntryWithMedia,
  type MarkRef,
  type MediaCopy,
  type MediaRow,
  type Tables,
  type TimelineItem,
  toEntryError,
  type WatchEntryRow,
  type WatchStatus,
} from '@watchline/domain';

/** The reader's Language: French or English. */
type Language = Enums<'app_language'>;

const ENTRY_SELECT = '*, media(*), watch_entry_notes(notes)';

/** The raw PostgREST row for ENTRY_SELECT: the entry with its embedded media and notes rows. */
type PostgrestEntryRow = WatchEntryRow & {
  media: MediaRow;
  watch_entry_notes: { notes: string | null } | null;
};

function toEntry({ watch_entry_notes, ...entry }: PostgrestEntryRow): EntryWithMedia {
  return { ...entry, notes: watch_entry_notes?.notes ?? null };
}

/** Newest `updated_at` first. PostgREST writes the timestamps as ISO strings in UTC, which sort
 *  as text, to the microsecond, as the database ordered them. */
function byNewestUpdate(a: EntryWithMedia, b: EntryWithMedia): number {
  if (a.updated_at === b.updated_at) return 0;
  return a.updated_at > b.updated_at ? -1 : 1;
}

/**
 * All of a user's entries (with media), newest `updated_at` first. Read in pages ordered by
 * `id`, which no write changes, so an entry written between two pages is neither skipped nor
 * read twice; the newest-first order is applied once every page is in.
 */
export async function fetchEntries(
  client: Client,
  userId: string,
  pageSize = READ_PAGE_SIZE,
): Promise<EntryWithMedia[]> {
  const rows = await readInPages(async (from, to) => {
    const { data, error } = await client
      .from('watch_entries')
      .select(ENTRY_SELECT)
      .eq('user_id', userId)
      .order('id')
      .range(from, to);
    if (error) throw error;
    return data as PostgrestEntryRow[];
  }, pageSize);
  return rows.map(toEntry).sort(byNewestUpdate);
}

/** The entry fields update_entry (0028) edits: Rating, notes and Paused. A Status only
 *  moves through setStatus, trackMedia, markEpisodes and unmarkEpisodes. */
export type EntryPatch = Partial<Pick<EntryWithMedia, 'rating' | 'notes' | 'paused'>>;

interface UpdateParams {
  entryId: string;
  patch: EntryPatch;
}

/** One update_entry call (0021), so a Rating and its notes save together or not at all. */
export async function updateEntry(
  client: Client,
  { entryId, patch }: UpdateParams,
): Promise<EntryWithMedia> {
  const { error: updateError } = await client.rpc('update_entry', {
    p_entry_id: entryId,
    p_patch: patch,
  });
  if (updateError) throw updateError;
  const { data, error } = await client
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
  client: Client,
  fn: 'mark_episodes' | 'unmark_episodes',
  mediaId: string,
  episodes: MarkRef[],
): Promise<EntryChange> {
  const { data, error } = await client.rpc(fn, {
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
  client: Client,
  fn: 'set_status' | 'track_media',
  mediaId: string,
  status: WatchStatus,
): Promise<EntryChange> {
  const { data, error } = await client.rpc(fn, { p_media_id: mediaId, p_status: status });
  if (error) throw toEntryError(error);
  return toEntryChange(data);
}

/**
 * Sets a Status by hand, in one transaction, creating its Watch Entry if needed. Completed
 * on a Series Marks every Episode not yet Marked. Throws an EntryError when the database
 * refuses (not_synced, not_all_aired), and saves nothing then.
 */
export function setStatus(
  client: Client,
  mediaId: string,
  status: WatchStatus,
): Promise<EntryChange> {
  return changeStatus(client, 'set_status', mediaId, status);
}

/** Adds a Media at a Status, as setStatus would. A Media already tracked comes back as it
 *  is: its Status, dates and Marks are kept, and `previousStatus` is its own Status. */
export function trackMedia(
  client: Client,
  mediaId: string,
  status: WatchStatus,
): Promise<EntryChange> {
  return changeStatus(client, 'track_media', mediaId, status);
}

/**
 * Marks Episodes of a Series and moves its Status, in one database transaction. Tracks the
 * Series as Watching when it isn't yet. Throws a EntryError when the database refuses
 * (not_synced, not_in_catalogue, not_aired), and saves nothing then.
 */
export function markEpisodes(
  client: Client,
  mediaId: string,
  episodes: MarkRef[],
): Promise<EntryChange> {
  return changeMarks(client, 'mark_episodes', mediaId, episodes);
}

/** Takes back Marks and moves the Status, in one transaction. EntryError entry_not_found
 *  when the Media isn't tracked. */
export function unmarkEpisodes(
  client: Client,
  mediaId: string,
  episodes: MarkRef[],
): Promise<EntryChange> {
  return changeMarks(client, 'unmark_episodes', mediaId, episodes);
}

/** Removes a Media: erases the user's Watch Entry with its Marks and notes. Nothing
 *  happens when the Media isn't tracked. */
export async function removeEntry(client: Client, mediaId: string): Promise<void> {
  const { error } = await client.rpc('remove_entry', { p_media_id: mediaId });
  if (error) throw error;
}

const COPY_SELECT =
  '*, seasons(season_number, name, name_en, is_special, episodes(episode_number, title, title_en, air_date))';

interface PostgrestCopyRow extends MediaRow {
  seasons: {
    season_number: number;
    name: string;
    name_en: string | null;
    is_special: boolean;
    episodes: {
      episode_number: number;
      title: string;
      title_en: string | null;
      air_date: string | null;
    }[];
  }[];
}

/**
 * The copy of one Media (with its Seasons and Episodes, in order) in the reader's Language,
 * or null if never synced. A copy from before the English (docs/adr/0012) reads in French
 * until it is synced again.
 */
export async function fetchMediaCopy(
  client: Client,
  ref: CatalogueRef,
  language: Language = 'fr',
): Promise<MediaCopy | null> {
  const read = (french: string, english: string | null) =>
    language === 'en' ? (english ?? french) : french;
  const { data, error } = await client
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
    title: read(row.title, row.title_en),
    posterPath: row.poster_path,
    backdropPath: row.backdrop_path,
    releaseDate: row.release_date,
    run: row.run,
    syncedAt: row.synced_at,
    seasons: row.seasons
      .map((s) => ({
        seasonNumber: s.season_number,
        name: read(s.name, s.name_en),
        isSpecial: s.is_special,
        episodes: s.episodes
          .map((e) => ({
            seasonNumber: s.season_number,
            episodeNumber: e.episode_number,
            title: read(e.title, e.title_en),
            airDate: e.air_date,
          }))
          .sort((a, b) => a.episodeNumber - b.episodeNumber),
      }))
      .sort((a, b) => a.seasonNumber - b.seasonNumber),
  };
}

/** A timeline_items() row. The generated type can't tell which columns are null: these are. */
interface TimelineItemRow {
  entry_id: string;
  media_id: string;
  tmdb_id: number;
  media_type: TimelineItem['mediaType'];
  title: string;
  poster_path: string | null;
  backdrop_path: string | null;
  kind: TimelineItem['kind'];
  date: string | null;
  season_number: number | null;
  episode_number: number | null;
  episode_title: string | null;
}

/**
 * The signed-in user's Timeline items (timeline_items(), 0034). Read in pages ordered by
 * `entry_id`, one row per Watch Entry, so none is cut off at max_rows; groupTimeline puts
 * them in date order.
 */
export async function fetchTimelineItems(
  client: Client,
  pageSize = READ_PAGE_SIZE,
): Promise<TimelineItem[]> {
  const rows = await readInPages(async (from, to) => {
    const { data, error } = await client.rpc('timeline_items').order('entry_id').range(from, to);
    if (error) throw error;
    return data as unknown as TimelineItemRow[];
  }, pageSize);
  return rows.map((r) => ({
    entryId: r.entry_id,
    mediaId: r.media_id,
    tmdbId: r.tmdb_id,
    mediaType: r.media_type,
    title: r.title,
    posterPath: r.poster_path,
    backdropPath: r.backdrop_path,
    kind: r.kind,
    date: r.date,
    episode:
      r.season_number === null || r.episode_number === null
        ? null
        : {
            seasonNumber: r.season_number,
            episodeNumber: r.episode_number,
            title: r.episode_title ?? '',
          },
  }));
}
