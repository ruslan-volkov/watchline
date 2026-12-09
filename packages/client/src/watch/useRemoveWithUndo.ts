import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { useAnalytics, useClient } from '../clientContext';
import type { Surface } from '../analytics/events';
import { removeEntry } from './api';
import { pendingRemoval } from './pendingRemoval';
import { watchKeys } from './watchKeys';
import type { EntryWithMedia, TimelineItem } from '@watchline/domain';

/** A Remove held back while its Undo toast shows. Call one of the two, once the User
 *  takes the Undo or the toast closes; after the other, or after a later Remove, each
 *  does nothing. */
export interface HeldRemove {
  /** Lets go of the Remove, so the entry comes back exactly as it was. */
  undo(): void;
  /** Sends the Remove. */
  toastClosed(): void;
}

/**
 * Remove with an Undo toast, held back until the toast closes (ADR 0013). The function it
 * returns takes the Media's entry off every list at once, and hands back the held Remove for
 * the toast. The Remove outlives the component that asked for it: whoever shows the toast
 * calls `toastClosed` when it goes, its screen leaving included.
 *
 * `surface` is where the hook is mounted; it rides along on the analytics event.
 */
export function useRemoveWithUndo(surface: Surface): (mediaId: string) => HeldRemove {
  const qc = useQueryClient();
  const client = useClient();
  const track = useAnalytics();

  const { mutate } = useMutation({
    mutationFn: (mediaId: string) => removeEntry(client, mediaId),
    onSuccess: (_data, mediaId) => {
      qc.setQueryData<EntryWithMedia[]>(watchKeys.entries(), (list) =>
        list?.filter((e) => e.media_id !== mediaId),
      );
      qc.setQueryData<TimelineItem[]>(watchKeys.timeline(), (items) =>
        items?.filter((item) => item.mediaId !== mediaId),
      );
      track('entry_removed', { source: surface });
    },
    onSettled: (_data, _error, mediaId) => {
      pendingRemoval(qc).settled(mediaId);
      void qc.invalidateQueries({ queryKey: watchKeys.all });
    },
  });

  return useCallback(
    (mediaId: string) => {
      const held = pendingRemoval(qc).hold(mediaId, () => mutate(mediaId));
      return { undo: held.cancel, toastClosed: held.send };
    },
    [qc, mutate],
  );
}
