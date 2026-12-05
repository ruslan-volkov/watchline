import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';

import { useAnalytics, useClient } from '../clientContext';
import type { MarkMode } from '../analytics/events';
import { type MarkRow, markEpisodes, unmarkEpisodes } from './api';
import { watchKeys } from './watchKeys';
import {
  justCompleted,
  type MarkRef,
  type MediaCopy,
  type TimelineItem,
  withMarks,
} from '@watchline/domain';
import { useSettleEntryChange } from './useSettleEntryChange';
import { useToday } from './useToday';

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
 * entry's Marks straight away (so the Marks and Progress move at once), and the entry's
 * Next Episode on the Timeline is worked out again from them against the cached copy of the
 * Series (withMarks), so Home moves at once too, offline included. Both are rolled back if
 * the server refuses. The Status is shown once the server has returned it. Both reject with an
 * EntryError, carrying the reason, when the database refused.
 */
export function useMarkEpisodes() {
  const qc = useQueryClient();
  const client = useClient();
  const track = useAnalytics();
  const today = useToday();

  /**
   * Applies a change to the entry's Marks now, and moves its Next Episode on the Timeline to
   * match when the Marks and the Series' copy are both cached; returns how to put them back.
   */
  const optimistic = useCallback(
    async (entryId: string | null, change: (rows: MarkRow[]) => MarkRow[]) => {
      if (!entryId) return undefined;
      const key = watchKeys.progress(entryId);
      const timelineKey = watchKeys.timeline();
      await Promise.all([
        qc.cancelQueries({ queryKey: key }),
        qc.cancelQueries({ queryKey: timelineKey }),
      ]);
      const before = qc.getQueryData<MarkRow[]>(key);
      const timelineBefore = qc.getQueryData<TimelineItem[]>(timelineKey);
      const after = change(before ?? []);
      qc.setQueryData<MarkRow[]>(key, after);

      const item = timelineBefore?.find((i) => i.entryId === entryId && i.kind === 'episode');
      const copy = item && qc.getQueryData<MediaCopy | null>(watchKeys.media('tv', item.tmdbId));
      if (!timelineBefore || !before || !copy) return { key, before, timelineBefore: undefined };
      const marks = after.map((m) => ({
        seasonNumber: m.season_number,
        episodeNumber: m.episode_number,
      }));
      qc.setQueryData(timelineKey, withMarks(timelineBefore, entryId, copy, marks, today));
      return { key, before, timelineBefore };
    },
    [qc, today],
  );

  const rollback = useCallback(
    (
      ctx:
        | {
            key: ReturnType<typeof watchKeys.progress>;
            before: MarkRow[] | undefined;
            timelineBefore: TimelineItem[] | undefined;
          }
        | undefined,
    ) => {
      if (!ctx) return;
      qc.setQueryData(ctx.key, ctx.before);
      if (ctx.timelineBefore) qc.setQueryData(watchKeys.timeline(), ctx.timelineBefore);
    },
    [qc],
  );

  const settle = useSettleEntryChange();

  const mark = useMutation({
    mutationFn: ({ mediaId, episodes }: MarkVars) => markEpisodes(client, mediaId, episodes),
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
        completed_entry: justCompleted(change),
      });
    },
  });

  const unmark = useMutation({
    mutationFn: ({ mediaId, episodes }: UnmarkVars) => unmarkEpisodes(client, mediaId, episodes),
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
