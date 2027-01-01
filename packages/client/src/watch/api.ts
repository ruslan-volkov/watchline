import type { CatalogueRef } from '@watchline/functions/sync-media/catalogue';
import type { QueryData } from '@supabase/supabase-js';
import type { Client } from '../createClient';
import { inBatches } from '../inBatches';
import { READ_PAGE_SIZE, readInPages } from '../readInPages';
import { inLanguage, type Language, mediaInLanguage } from '../language/inLanguage';
import {
  type Database,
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

const ENTRY_SELECT = '*, media(*), watch_entry_notes(notes)';

type PostgrestEntryRow = WatchEntryRow & {
  media: MediaRow;
  watch_entry_notes: { notes: string | null } | null;
};

function toEntry(
  { watch_entry_notes, media, ...entry }: PostgrestEntryRow,
  language: Language,
): EntryWithMedia {
  return {
    ...entry,
    media: mediaInLanguage(media, language),
    notes: watch_entry_notes?.notes ?? null,
  };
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
  language: Language,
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
    return data;
  }, pageSize);
  return rows.map((row) => toEntry(row, language)).sort(byNewestUpdate);
}

export type EntryPatch = Partial<Pick<EntryWithMedia, 'rating' | 'notes' | 'paused'>>;

interface UpdateParams {
  entryId: string;
  patch: EntryPatch;
}

export async function updateEntry(
  client: Client,
  { entryId, patch }: UpdateParams,
  language: Language,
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
  return toEntry(data, language);
}

export type MarkRow = Tables<'episode_progress'>;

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

export function setStatus(
  client: Client,
  mediaId: string,
  status: WatchStatus,
): Promise<EntryChange> {
  return changeStatus(client, 'set_status', mediaId, status);
}

export function trackMedia(
  client: Client,
  mediaId: string,
  status: WatchStatus,
): Promise<EntryChange> {
  return changeStatus(client, 'track_media', mediaId, status);
}

export function markEpisodes(
  client: Client,
  mediaId: string,
  episodes: MarkRef[],
): Promise<EntryChange> {
  return changeMarks(client, 'mark_episodes', mediaId, episodes);
}

export function unmarkEpisodes(
  client: Client,
  mediaId: string,
  episodes: MarkRef[],
): Promise<EntryChange> {
  return changeMarks(client, 'unmark_episodes', mediaId, episodes);
}

export async function removeEntry(client: Client, mediaId: string): Promise<void> {
  const { error } = await client.rpc('remove_entry', { p_media_id: mediaId });
  if (error) throw error;
}

const COPY_SELECT =
  '*, seasons(season_number, name, name_en, episodes(episode_number, title, title_en, air_date))';

const selectCopies = (client: Client) => client.from('media').select(COPY_SELECT);

type CopyRow = QueryData<ReturnType<typeof selectCopies>>[number];

function toCopy(data: CopyRow, language: Language): MediaCopy {
  const read = (french: string, english: string | null) => inLanguage(language, french, english);
  return {
    id: data.id,
    tmdbId: data.tmdb_id,
    mediaType: data.media_type,
    title: read(data.title, data.title_en),
    posterPath: data.poster_path,
    backdropPath: data.backdrop_path,
    releaseDate: data.release_date,
    run: data.run,
    syncedAt: data.synced_at,
    seasons: data.seasons
      .map((s) => ({
        seasonNumber: s.season_number,
        name: read(s.name, s.name_en),
        isSpecial: s.season_number === 0,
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

export async function fetchMediaCopy(
  client: Client,
  ref: CatalogueRef,
  language: Language,
): Promise<MediaCopy | null> {
  const { data, error } = await selectCopies(client)
    .eq('tmdb_id', ref.tmdbId)
    .eq('media_type', ref.mediaType)
    .maybeSingle();
  if (error) throw error;
  return data && toCopy(data, language);
}

export async function fetchSeriesCopies(
  client: Client,
  tmdbIds: readonly number[],
  language: Language,
): Promise<MediaCopy[]> {
  const batches = await Promise.all(
    inBatches(tmdbIds).map((batch) =>
      readInPages(async (from, to) => {
        const { data, error } = await selectCopies(client)
          .eq('media_type', 'tv')
          .in('tmdb_id', batch)
          .order('id')
          .range(from, to);
        if (error) throw error;
        return data;
      }),
    ),
  );
  return batches.flat().map((row) => toCopy(row, language));
}

type GeneratedTimelineItemRow =
  Database['public']['Functions']['timeline_items']['Returns'][number];

type NullableTimelineColumn =
  | 'poster_path'
  | 'backdrop_path'
  | 'date'
  | 'season_number'
  | 'episode_number'
  | 'episode_title'
  | 'title_en'
  | 'episode_title_en';

type TimelineItemRow = Omit<GeneratedTimelineItemRow, NullableTimelineColumn> & {
  [Column in NullableTimelineColumn]: GeneratedTimelineItemRow[Column] | null;
};

export async function fetchTimelineItems(
  client: Client,
  language: Language,
  pageSize = READ_PAGE_SIZE,
): Promise<TimelineItem[]> {
  const rows = await readInPages<TimelineItemRow>(async (from, to) => {
    const { data, error } = await client.rpc('timeline_items').order('entry_id').range(from, to);
    if (error) throw error;
    return data;
  }, pageSize);
  return rows.map((r) => ({
    entryId: r.entry_id,
    mediaId: r.media_id,
    tmdbId: r.tmdb_id,
    mediaType: r.media_type,
    title: inLanguage(language, r.title, r.title_en),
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
            title: inLanguage(language, r.episode_title ?? '', r.episode_title_en),
          },
  }));
}
