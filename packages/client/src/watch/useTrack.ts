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

/**
 * Adding a Media and setting a Status by hand, from list rows and screens that know a Media
 * rather than its entry. Each is one database transaction (0028) and resolves to the
 * EntryChange, so the caller can tell whether the entry has just become Completed
 * (`justCompleted`). The Status is shown once the server has returned it; nothing changes
 * on screen before. Both reject with an EntryError when the database refuses.
 *
 * Every caller reports a failure with its own alert, so neither raises the app's global one
 * (`callerReportsFailures`). They aren't cancelled when the screen that started them unmounts,
 * and `Alert.alert` is global, so a caller's alert in a `catch` still shows after the user left.
 *
 * The returned Watch Entry goes straight into the entries list (useSettleEntryChange).
 *
 * In an app that welcomes Guests, the first Track of someone with no session creates the
 * Guest first (ADR 0007), in the same mutation: one gesture, and nothing written when the
 * Guest could not be created.
 *
 * `surface` is where the hook is mounted; it rides along on the analytics events. `now` is
 * the clock that says whether the copy a Track used is stale.
 */
export function useTrack(surface: Surface, now: () => Date = () => new Date()) {
  const settle = useSettleEntryChange();
  const client = useClient();
  const qc = useQueryClient();
  const track = useAnalytics();
  const language = useLanguage();
  const welcomesGuests = useWelcomesGuests();
  // Kept in a ref, so a new clock each render doesn't make new callbacks.
  const clock = useRef(now);
  clock.current = now;

  /** Tracks a Media at a Status, making sure its copy exists first, as fresh as the Status
   *  needs (copyFreshnessFor). A Media already tracked is left as it is. A stale copy is
   *  refreshed in the background once the Track has succeeded. */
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

  /** Sets the Status of a Media whose copy exists, creating its Watch Entry if needed.
   *  `media` is its Media row, when the caller holds one: a new Watch Entry then goes
   *  straight into the entries list. */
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
