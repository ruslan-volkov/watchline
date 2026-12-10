import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import type { EntryChange } from './api';
import { pendingRemoval } from './pendingRemoval';
import { watchKeys } from './watchKeys';
import type { EntryWithMedia, MediaRow } from '@watchline/domain';
import { withEntry } from './track';

/**
 * Writes what a Status-moving action returned into the cache (the entry's Marks, and the
 * entry in the user's list, inserted if new: withEntry), then refreshes the lists built from
 * them in the background, the Timeline items included, so the server's version replaces it.
 * `media` is the Media row the caller holds (sync-media's answer): without it, an entry the
 * list doesn't hold yet waits for that refresh. A Remove of the same Media still waiting on
 * its Undo toast is cancelled (ADR 0014).
 */
export function useSettleEntryChange() {
  const qc = useQueryClient();
  return useCallback(
    (change: EntryChange, media?: MediaRow) => {
      pendingRemoval(qc).cancel(change.entry.media_id);
      qc.setQueryData(watchKeys.progress(change.entry.id), change.marks);
      qc.setQueryData<EntryWithMedia[]>(watchKeys.entries(), (list) =>
        withEntry(list, change.entry, media),
      );
      void qc.invalidateQueries({ queryKey: watchKeys.entries() });
      void qc.invalidateQueries({ queryKey: watchKeys.progressAllAny() });
      // A Mark moves the Next Episode on; a Status moves the entry in or out.
      void qc.invalidateQueries({ queryKey: watchKeys.timeline() });
    },
    [qc],
  );
}
