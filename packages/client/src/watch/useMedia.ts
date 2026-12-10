import { useQuery } from '@tanstack/react-query';
import { useCallback, useMemo, useRef } from 'react';

import { fetchProgress } from '../episodes/api';
import { syncMedia } from '../media/syncMedia';
import { type EntryChange, fetchMediaCopy } from './api';
import { watchKeys } from './watchKeys';
import { useClient, useLanguage } from '../clientContext';
import { EntryError, type MarkRef, seriesProgress, type WatchStatus } from '@watchline/domain';
import type { CatalogueRef } from '../../../../supabase/functions/sync-media/catalogue';
import { useEntryMutations } from './useEntryMutations';
import { useMarkEpisodes } from './useMarkEpisodes';
import { useRevalidateCopy } from './useRevalidateCopy';
import { useTrack } from './useTrack';
import { useToday } from './useToday';
import { useWatchEntries } from './useWatchEntries';

const notSynced = () => Promise.reject(new EntryError('not_synced', []));
const notTracked = () => Promise.reject(new EntryError('entry_not_found', []));

/**
 * Everything a screen needs about one Media: Watchline's copy of it in the User's Language
 * (a change of Language resets `watchKeys.copies()`), the user's Watch
 * Entry, for a Series its Progress against the copy, and every action on it.
 *
 * Opening it shows the stored copy straight away, and refreshes it in the background when
 * it is missing or stale (useRevalidateCopy). Marks move on screen at once and roll back if
 * the server refuses; a Status is shown once the server has returned it. Every action that
 * the database refuses rejects with an EntryError carrying the reason.
 */
export function useMedia(ref: CatalogueRef) {
  const { mediaType, tmdbId } = ref;
  const client = useClient();
  const language = useLanguage();

  const copyQuery = useQuery({
    queryKey: watchKeys.media(mediaType, tmdbId),
    queryFn: () => fetchMediaCopy(client, { mediaType, tmdbId }, language),
  });
  const copy = copyQuery.data ?? null;
  const loaded = copyQuery.isSuccess;
  const syncError = useRevalidateCopy(ref, loaded ? copy : undefined);

  const { data: entries } = useWatchEntries();
  const entry =
    entries?.find((e) => e.media.tmdb_id === tmdbId && e.media.media_type === mediaType) ?? null;

  const marksQuery = useQuery({
    queryKey: watchKeys.progress(entry?.id ?? 'none'),
    queryFn: () => fetchProgress(client, entry?.id as string),
    enabled: !!entry,
  });

  const today = useToday();
  const marks = marksQuery.data;
  const markRefs = useMemo<MarkRef[]>(
    () =>
      (marks ?? []).map((m) => ({
        seasonNumber: m.season_number,
        episodeNumber: m.episode_number,
      })),
    [marks],
  );
  const progress = useMemo(
    () => (copy?.mediaType === 'tv' ? seriesProgress(copy, markRefs, today) : null),
    [copy, markRefs, today],
  );
  const markedKeys = useMemo(
    () => new Set(markRefs.map((m) => `${m.seasonNumber}-${m.episodeNumber}`)),
    [markRefs],
  );

  // The entry an action just created isn't in the entries list until it is read again:
  // Rate, Pause and Remove fall back on it.
  const lastEntryId = useRef<string | null>(null);
  const settled = useCallback((change: EntryChange) => {
    lastEntryId.current = change.entry.id;
    return change;
  }, []);
  const entryId = entry?.id ?? null;
  const knownEntryId = () => entryId ?? lastEntryId.current;

  const marking = useMarkEpisodes();
  const statusActions = useTrack('media_detail');
  const { update, remove: removeEntry } = useEntryMutations('media_detail');
  const mediaId = copy?.id ?? null;

  const markEpisodes = useCallback(
    (episodes: MarkRef[], mode: 'manual' | 'cascade') =>
      mediaId ? marking.mark({ mediaId, entryId, episodes, mode }).then(settled) : notSynced(),
    [marking, mediaId, entryId, settled],
  );
  const unmarkEpisodes = useCallback(
    (episodes: MarkRef[]) =>
      mediaId ? marking.unmark({ mediaId, entryId, episodes }).then(settled) : notSynced(),
    [marking, mediaId, entryId, settled],
  );

  const setStatus = useCallback(
    async (status: WatchStatus) => {
      if (mediaId) return settled(await statusActions.setStatus({ mediaId, status }));
      // A Media with no copy yet is synced before its entry is created.
      const { media } = await syncMedia(client, { ref: { mediaType, tmdbId } });
      return settled(await statusActions.setStatus({ mediaId: media.id, status, media }));
    },
    [client, statusActions, mediaId, mediaType, tmdbId, settled],
  );

  return {
    /** The stored copy; null until synced once. */
    copy,
    /** The user's Watch Entry, or null when the Media isn't tracked. */
    entry,
    /** A Series' Progress against the copy; null for a Movie or before the copy exists. */
    progress,
    /** The copy is being read, or synced for the first time. */
    isLoading: copyQuery.isLoading || (loaded && copy === null && syncError === null),
    /** Why the last refresh failed; the stored copy, if any, is still shown. */
    syncError,
    /** Whether an Episode is Marked, Specials and Episodes the copy no longer lists included. */
    isMarked: (episode: MarkRef) =>
      markedKeys.has(`${episode.seasonNumber}-${episode.episodeNumber}`),
    /** Marks these Episodes; `mode` says whether they are a Cascade. The flow is `useMarkFlow`. */
    markEpisodes,
    /** Takes back the Marks on these Episodes. */
    unmarkEpisodes,
    /**
     * Sets the Status by hand, creating the Watch Entry if needed; Completed on a Series Marks
     * every Episode not yet Marked, and is refused (not_all_aired) until each has Aired.
     */
    setStatus,
    /** Saves the Rating and its notes. */
    rate: (rating: number | null, notes: string | null) => {
      const id = knownEntryId();
      return id ? update.mutateAsync({ entryId: id, patch: { rating, notes } }) : notTracked();
    },
    /** Pauses the entry, or brings it back. */
    pause: (paused: boolean) => {
      const id = knownEntryId();
      return id ? update.mutateAsync({ entryId: id, patch: { snoozed: paused } }) : notTracked();
    },
    /** Removes the entry on a Media by its id: what Undo does to an entry a Cascade created. */
    removeEntry: (id: string) => removeEntry.mutateAsync(id),
    /** Removes the entry: its Status, Marks, Rating and notes are erased. */
    remove: () => {
      const id = entry?.media_id ?? mediaId;
      return id ? removeEntry.mutateAsync(id) : notTracked();
    },
  };
}
