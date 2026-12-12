import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useMemo, useRef } from 'react';

import { syncMedia } from '../media/syncMedia';
import { setStatus, trackMedia } from './api';
import { becomeGuest } from '../auth/api';
import { useAnalytics, useClient, useLanguage, useWelcomesGuests } from '../clientContext';
import type { Surface } from '../analytics/events';
import type { MediaRow, MediaSummary, WatchStatus } from '@watchline/domain';
import { callerReportsFailures } from './mutationFailures';
import { refreshCopyInBackground } from './refreshCopy';
import { copyFreshnessFor, needsBackgroundRefresh } from './track';
import { useSettleEntryChange } from './useSettleEntryChange';

export function useTrack(surface: Surface, now: () => Date = () => new Date()) {
  const settle = useSettleEntryChange();
  const client = useClient();
  const qc = useQueryClient();
  const track = useAnalytics();
  const language = useLanguage();
  const welcomesGuests = useWelcomesGuests();
  const clock = useRef(now);
  clock.current = now;

  const add = useMutation({
    meta: callerReportsFailures,
    mutationFn: async (vars: { summary: MediaSummary; status: WatchStatus }) => {
      if (welcomesGuests) await becomeGuest(client, language);
      const sync = await syncMedia(
        client,
        { ref: { mediaType: vars.summary.mediaType, tmdbId: vars.summary.tmdbId } },
        copyFreshnessFor(vars.status),
      );
      return { change: await trackMedia(client, sync.mediaId, vars.status), sync };
    },
    onSuccess: ({ change, sync }, vars) => {
      settle(change, sync.media);
      if (needsBackgroundRefresh(sync, clock.current())) {
        const { mediaType, tmdbId } = vars.summary;
        void refreshCopyInBackground(client, qc, { mediaType, tmdbId });
      }
      if (change.previousStatus === null) {
        track('entry_added', {
          media_type: vars.summary.mediaType,
          status: change.entry.status,
          tmdb_id: vars.summary.tmdbId,
          source: surface,
        });
      }
    },
  });

  const set = useMutation({
    meta: callerReportsFailures,
    mutationFn: (vars: { mediaId: string; status: WatchStatus; media?: MediaRow }) =>
      setStatus(client, vars.mediaId, vars.status),
    onSuccess: (change, vars) => {
      if (change.previousStatus !== change.entry.status) {
        track('entry_status_changed', { status: change.entry.status, source: surface });
      }
      settle(change, vars.media);
    },
  });

  const addAsync = add.mutateAsync;
  const setAsync = set.mutateAsync;
  return useMemo(
    () => ({
      add: async (vars: { summary: MediaSummary; status: WatchStatus }) =>
        (await addAsync(vars)).change,
      setStatus: setAsync,
    }),
    [addAsync, setAsync],
  );
}
