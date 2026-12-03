import { useQuery } from '@tanstack/react-query';
import { useCallback, useMemo, useRef } from 'react';

import { fetchProgress } from '@/features/episodes/api';
import { syncMedia } from '@/features/media/syncMedia';
import { useClient } from '@/lib/clientContext';
import type { WatchStatus } from '@/media/types';
import type { CatalogueRef } from '../../../../../supabase/functions/sync-media/catalogue';
import { type EntryChange, fetchMediaCopy } from './api';
import { cascadeUndo } from './cascadeUndo';
import { EntryError } from './entryError';
import { type MarkRef, seriesProgress } from './seriesProgress';
import { useEntryMutations } from './useEntryMutations';
import { useMarkEpisodes } from './useMarkEpisodes';
import { useRevalidateCopy } from './useRevalidateCopy';
import { useTrack } from './useTrack';
import { useToday } from './useToday';
import { useWatchEntries } from './useWatchEntries';
import { watchKeys } from './watchKeys';

/** What a Mark returns: the change, the Episodes it Marked, and how to take it back. */
export interface MarkResult {
  change: EntryChange;
  /** The Episode tapped, after the earlier ones when it was a Cascade. */
  episodes: MarkRef[];
  /**
   * Takes the Mark back and puts back the Status from before it (`cascadeUndo`): Removes
   * an entry the Mark created, and leaves a Series that was Completed as the Unmark left it.
   */
  undo(): Promise<void>;
}

const notSynced = () => Promise.reject(new EntryError('not_synced', []));
const notTracked = () => Promise.reject(new EntryError('entry_not_found', []));

/**
 * Everything a screen needs about one Media: Watchline's copy of it, the user's Watch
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

  const copyQuery = useQuery({
    queryKey: watchKeys.media(mediaType, tmdbId),
    queryFn: () => fetchMediaCopy(client, { mediaType, tmdbId }),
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
      // A Media with no copy yet is synced before its entry is created.
      const id = mediaId ?? (await syncMedia(client, { ref: { mediaType, tmdbId } })).mediaId;
      return settled(await statusActions.setStatus({ mediaId: id, status }));
    },
    [client, statusActions, mediaId, mediaType, tmdbId, settled],
  );

  const undoMark = useCallback(
    async (episodes: MarkRef[], marked: EntryChange) => {
      const undo = cascadeUndo(marked.previousStatus);
      if (undo.remove) {
        await removeEntry.mutateAsync(marked.entry.media_id);
        return;
      }
      const after = await unmarkEpisodes(episodes);
      if (undo.restore !== null && undo.restore !== after.entry.status) {
        await setStatus(undo.restore);
      }
    },
    [removeEntry, unmarkEpisodes, setStatus],
  );

  const mark = useCallback(
    async (episode: MarkRef, options: { withEarlier?: boolean } = {}): Promise<MarkResult> => {
      const earlier = options.withEarlier ? (progress?.earlierUnwatched(episode) ?? []) : [];
      const episodes = [...earlier, episode];
      const change = await markEpisodes(episodes, earlier.length > 0 ? 'cascade' : 'manual');
      return { change, episodes, undo: () => undoMark(episodes, change) };
    },
    [progress, markEpisodes, undoMark],
  );

  const season = (seasonNumber: number) =>
    progress?.season(seasonNumber) ?? { aired: [], airedUnwatched: [] };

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
    /**
     * Marks an Episode, and with `withEarlier` every earlier Aired one not yet Marked (a
     * Cascade). On an untracked Series this tracks it as Watching.
     */
    mark,
    /** Takes back the Mark on one Episode. */
    unmark: (episode: MarkRef) => unmarkEpisodes([episode]),
    /** Marks every Aired Episode of a Season not yet Marked. Not a Cascade: nothing asked. */
    markSeason: (seasonNumber: number) =>
      markEpisodes(season(seasonNumber).airedUnwatched, 'manual'),
    /** Takes back the Marks on every Aired Episode of a Season. */
    unmarkSeason: (seasonNumber: number) => unmarkEpisodes(season(seasonNumber).aired),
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
    /** Removes the entry: its Status, Marks, Rating and notes are erased. */
    remove: () => {
      const id = entry?.media_id ?? mediaId;
      return id ? removeEntry.mutateAsync(id) : notTracked();
    },
  };
}
