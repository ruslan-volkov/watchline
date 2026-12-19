import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { useAnalytics, useClient } from '../clientContext';
import type { Surface } from '../analytics/events';
import { removeEntry } from './api';
import { pendingRemoval } from './pendingRemoval';
import { watchKeys } from './watchKeys';
import type { EntryWithMedia, TimelineItem } from '@watchline/domain';

export interface HeldRemove {
  undo(): void;
  toastClosed(): void;
  whenCancelled(listener: () => void): void;
}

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
      return { undo: held.cancel, toastClosed: held.send, whenCancelled: held.whenCancelled };
    },
    [qc, mutate],
  );
}
