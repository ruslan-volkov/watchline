import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import type { EntryChange } from './api';
import { pendingRemoval } from './pendingRemoval';
import { watchKeys } from './watchKeys';
import type { EntryWithMedia } from '@watchline/domain';

/**
 * Writes what a Status-moving action returned into the cache (the entry's Marks, and the
 * entry in the user's list), then refreshes the lists built from them, the Timeline items included.
 * A Remove of the same Media still waiting on its Undo toast is cancelled (ADR 0014).
 */
export function useSettleEntryChange() {
  const qc = useQueryClient();
  return useCallback(
    (change: EntryChange) => {
      pendingRemoval(qc).cancel(change.entry.media_id);
      qc.setQueryData(watchKeys.progress(change.entry.id), change.marks);
      qc.setQueryData<EntryWithMedia[]>(watchKeys.entries(), (list) =>
        list?.map((e) => (e.id === change.entry.id ? { ...e, ...change.entry } : e)),
      );
      void qc.invalidateQueries({ queryKey: watchKeys.entries() });
      void qc.invalidateQueries({ queryKey: watchKeys.progressAllAny() });
      // A Mark moves the Next Episode on; a Status moves the entry in or out.
      void qc.invalidateQueries({ queryKey: watchKeys.timeline() });
    },
    [qc],
  );
}
