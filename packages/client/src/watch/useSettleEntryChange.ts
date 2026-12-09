import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import type { EntryChange } from './api';
import { watchKeys } from './watchKeys';
import type { EntryWithMedia, MediaRow } from '@watchline/domain';
import { withEntry } from './track';

/**
 * Writes what a Status-moving action returned into the cache (the entry's Marks, and the
 * entry in the user's list, inserted if new: withEntry), then refreshes the lists built from
 * them in the background, the Timeline items included, so the server's version replaces it.
 * `media` is the Media row the caller holds (sync-media's answer): without it, an entry the
 * list doesn't hold yet waits for that refresh.
 */
export function useSettleEntryChange() {
  const qc = useQueryClient();
  return useCallback(
    (change: EntryChange, media?: MediaRow) => {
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
