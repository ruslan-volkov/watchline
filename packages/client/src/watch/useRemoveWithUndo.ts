import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef } from 'react';

import { useAnalytics, useClient } from '../clientContext';
import type { Surface } from '../analytics/events';
import { removeEntry } from './api';
import { pendingRemoval } from './pendingRemoval';
import { watchKeys } from './watchKeys';
import type { EntryWithMedia, TimelineItem } from '@watchline/domain';

/**
 * Remove with an Undo toast, held back until the toast closes (ADR 0013). `remove` takes the
 * Media's entry off every list at once; `toastClosed` sends the Remove, and `undo` lets go of
 * it, so the entry comes back exactly as it was. Unmounting sends it too.
 *
 * `surface` is where the hook is mounted; it rides along on the analytics event.
 */
export function useRemoveWithUndo(surface: Surface) {
  const qc = useQueryClient();
  const client = useClient();
  const track = useAnalytics();
  const pending = pendingRemoval(qc);
  const mine = useRef<string | null>(null);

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
      pending.settled(mediaId);
      void qc.invalidateQueries({ queryKey: watchKeys.all });
    },
  });

  const remove = useCallback(
    (mediaId: string) => {
      mine.current = mediaId;
      pending.hold(mediaId, () => mutate(mediaId));
    },
    [pending, mutate],
  );
  const undo = useCallback(() => {
    if (mine.current) pending.cancel(mine.current);
    mine.current = null;
  }, [pending]);
  const toastClosed = useCallback(() => {
    if (mine.current) pending.send(mine.current);
    mine.current = null;
  }, [pending]);

  useEffect(() => toastClosed, [toastClosed]);

  return useMemo(() => ({ remove, undo, toastClosed }), [remove, undo, toastClosed]);
}
