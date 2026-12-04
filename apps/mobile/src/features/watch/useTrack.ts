import { useMutation } from '@tanstack/react-query';
import { useMemo } from 'react';

import { syncMedia } from '@/features/media/syncMedia';
import { useAnalytics, useClient } from '@/lib/clientContext';
import type { Surface } from '@/lib/events';
import type { MediaSummary, WatchStatus } from '@watchline/domain';
import { setStatus, trackMedia } from './api';
import { useSettleEntryChange } from './useSettleEntryChange';

/**
 * Adding a Media and setting a Status by hand, from list rows and screens that know a Media
 * rather than its entry. Each is one database transaction (0028) and resolves to the
 * EntryChange, so the caller can tell whether the entry has just become Completed
 * (`justCompleted`). The Status is shown once the server has returned it; nothing changes
 * on screen before. Both reject with an EntryError when the database refuses.
 *
 * `surface` is where the hook is mounted; it rides along on the analytics events.
 */
export function useTrack(surface: Surface) {
  const settle = useSettleEntryChange();
  const client = useClient();
  const track = useAnalytics();

  /** Adds a Media at a Status, syncing it into the copy first. A Media already tracked is
   *  left as it is. */
  const add = useMutation({
    mutationFn: async (vars: { summary: MediaSummary; status: WatchStatus }) => {
      const { mediaId } = await syncMedia(client, {
        ref: { mediaType: vars.summary.mediaType, tmdbId: vars.summary.tmdbId },
      });
      return trackMedia(client, mediaId, vars.status);
    },
    onSuccess: (change, vars) => {
      settle(change);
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

  /** Sets the Status of a Media whose copy exists, creating its Watch Entry if needed. */
  const set = useMutation({
    mutationFn: (vars: { mediaId: string; status: WatchStatus }) =>
      setStatus(client, vars.mediaId, vars.status),
    onSuccess: (change) => {
      if (change.previousStatus !== change.entry.status) {
        track('entry_status_changed', { status: change.entry.status, source: surface });
      }
      settle(change);
    },
  });

  const addAsync = add.mutateAsync;
  const setAsync = set.mutateAsync;
  return useMemo(() => ({ add: addAsync, setStatus: setAsync }), [addAsync, setAsync]);
}
