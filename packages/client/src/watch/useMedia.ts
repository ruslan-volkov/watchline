import { useQuery } from '@tanstack/react-query';
import { useCallback, useMemo, useRef } from 'react';

import { fetchProgress } from '../episodes/api';
import { syncMedia } from '../media/syncMedia';
import { type EntryChange, type EntryPatch, fetchMediaCopy } from './api';
import { watchKeys } from './watchKeys';
import { useClient, useLanguage } from '../clientContext';
import { EntryError, type MarkRef, seriesProgress, type WatchStatus } from '@watchline/domain';
import type { CatalogueRef } from '@watchline/functions/sync-media/catalogue';
import { useEntryMutations } from './useEntryMutations';
import { useMarkEpisodes } from './useMarkEpisodes';
import { type HeldRemove, useRemoveWithUndo } from './useRemoveWithUndo';
import { useRevalidateCopy } from './useRevalidateCopy';
import { useTrack } from './useTrack';
import { useToday } from './useToday';
import { useWatchEntries } from './useWatchEntries';

const notSynced = () => Promise.reject(new EntryError('not_synced', []));
const notTracked = () => Promise.reject(new EntryError('entry_not_found', []));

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
  const holdRemove = useRemoveWithUndo('media_detail');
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
      const { media } = await syncMedia(client, { ref: { mediaType, tmdbId } });
      return settled(await statusActions.setStatus({ mediaId: media.id, status, media }));
    },
    [client, statusActions, mediaId, mediaType, tmdbId, settled],
  );

  return {
    copy,
    entry,
    progress,
    isLoading: copyQuery.isLoading || (loaded && copy === null && syncError === null),
    syncError,
    isMarked: (episode: MarkRef) =>
      markedKeys.has(`${episode.seasonNumber}-${episode.episodeNumber}`),
    markEpisodes,
    unmarkEpisodes,
    setStatus,
    rate: (rating: number | null, notes: string | null) => {
      const id = knownEntryId();
      return id ? update.mutateAsync({ entryId: id, patch: { rating, notes } }) : notTracked();
    },
    edit: (patch: Pick<EntryPatch, 'rating' | 'notes'>) => {
      const id = knownEntryId();
      return id ? update.mutateAsync({ entryId: id, patch }) : notTracked();
    },
    pause: (paused: boolean) => {
      const id = knownEntryId();
      return id ? update.mutateAsync({ entryId: id, patch: { paused } }) : notTracked();
    },
    removeEntry: (id: string) => removeEntry.mutateAsync(id),
    remove: () => {
      const id = entry?.media_id ?? mediaId;
      return id ? removeEntry.mutateAsync(id) : notTracked();
    },
    removeWithUndo: (): HeldRemove | null => {
      const id = entry?.media_id ?? mediaId;
      return id ? holdRemove(id) : null;
    },
  };
}
