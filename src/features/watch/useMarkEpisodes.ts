import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';

import { track, type MarkMode } from '@/lib/analytics';
import {
  type EntryChange,
  type EntryWithMedia,
  type MarkRow,
  markEpisodes,
  unmarkEpisodes,
} from './api';
import type { MarkRef } from './seriesProgress';
import { useToday } from './useToday';
import { watchKeys } from './watchKeys';

export interface MarkVars {
  mediaId: string;
  /** The entry when the Media is tracked; a Mark on an untracked Series creates it. */
  entryId: string | null;
  episodes: MarkRef[];
  mode: MarkMode;
}

export interface UnmarkVars {
  mediaId: string;
  /** Only for the on-screen change: the server finds the entry by Media. */
  entryId: string | null;
  episodes: MarkRef[];
}

const sameEpisode = (row: MarkRow, ref: MarkRef) =>
  row.season_number === ref.seasonNumber && row.episode_number === ref.episodeNumber;

/**
 * Mark and Unmark, through the database functions that also move the Status (0025).
 *
 * Only the Marks change on screen before the server replies: they are written into the
 * entry's Marks straight away (so ticks and Progress move at once) and rolled back if the
 * server refuses. The Status is shown once the server has returned it. Both reject with a
 * MarkError, carrying the reason, when the database refused.
 */
export function useMarkEpisodes() {
  const qc = useQueryClient();
  const today = useToday();

  /** Applies a change to the entry's Marks now; returns how to put them back. */
  const optimistic = useCallback(
    async (entryId: string | null, change: (rows: MarkRow[]) => MarkRow[]) => {
      if (!entryId) return undefined;
      const key = watchKeys.progress(entryId);
      await qc.cancelQueries({ queryKey: key });
      const before = qc.getQueryData<MarkRow[]>(key);
      qc.setQueryData<MarkRow[]>(key, (rows) => change(rows ?? []));
      return { key, before };
    },
    [qc],
  );

  const rollback = useCallback(
    (
      ctx:
        | { key: ReturnType<typeof watchKeys.progress>; before: MarkRow[] | undefined }
        | undefined,
    ) => {
      if (ctx) qc.setQueryData(ctx.key, ctx.before);
    },
    [qc],
  );

  /** Writes what the server returned, then refreshes the lists built from it. */
  const settle = useCallback(
    (change: EntryChange) => {
      qc.setQueryData(watchKeys.progress(change.entry.id), change.marks);
      qc.setQueryData<EntryWithMedia[]>(watchKeys.entries(), (list) =>
        list?.map((e) => (e.id === change.entry.id ? { ...e, ...change.entry } : e)),
      );
      void qc.invalidateQueries({ queryKey: watchKeys.entries() });
      void qc.invalidateQueries({ queryKey: watchKeys.progressAllAny() });
    },
    [qc],
  );

  const mark = useMutation({
    mutationFn: ({ mediaId, episodes }: MarkVars) => markEpisodes(mediaId, episodes),
    onMutate: ({ entryId, episodes }: MarkVars) =>
      optimistic(entryId, (rows) => [
        ...rows,
        ...episodes
          .filter((ref) => !rows.some((row) => sameEpisode(row, ref)))
          .map((ref) => ({
            id: `optimistic:${ref.seasonNumber}-${ref.episodeNumber}`,
            entry_id: entryId as string,
            season_number: ref.seasonNumber,
            episode_number: ref.episodeNumber,
            watched_at: today,
          })),
      ]),
    onError: (_error, _vars, ctx) => rollback(ctx),
    onSuccess: (change, vars) => {
      settle(change);
      track('episode_marked', {
        mode: vars.mode,
        count: vars.episodes.length,
        completed_entry:
          change.previousStatus !== 'completed' && change.entry.status === 'completed',
      });
    },
  });

  const unmark = useMutation({
    mutationFn: ({ mediaId, episodes }: UnmarkVars) => unmarkEpisodes(mediaId, episodes),
    onMutate: ({ entryId, episodes }: UnmarkVars) =>
      optimistic(entryId, (rows) =>
        rows.filter((row) => !episodes.some((ref) => sameEpisode(row, ref))),
      ),
    onError: (_error, _vars, ctx) => rollback(ctx),
    onSuccess: (change, vars) => {
      settle(change);
      track('episode_unmarked', { count: vars.episodes.length });
    },
  });

  const markAsync = mark.mutateAsync;
  const unmarkAsync = unmark.mutateAsync;
  return useMemo(() => ({ mark: markAsync, unmark: unmarkAsync }), [markAsync, unmarkAsync]);
}
