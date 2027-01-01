import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import type { EntryChange } from './api';
import { pendingRemoval } from './pendingRemoval';
import { watchKeys } from './watchKeys';
import type { EntryWithMedia, MediaRow } from '@watchline/domain';
import { withEntry } from './track';

export function useSettleEntryChange() {
  const qc = useQueryClient();
  return useCallback(
    (change: EntryChange, media?: MediaRow) => {
      pendingRemoval(qc).cancel(change.entry.media_id);
      const marks = watchKeys.progress(change.entry.id);
      void qc.cancelQueries({ queryKey: marks, exact: true });
      qc.setQueryData(marks, change.marks);
      qc.setQueryData<EntryWithMedia[]>(watchKeys.entries(), (list) =>
        withEntry(list, change.entry, media),
      );
      void qc.invalidateQueries({ queryKey: watchKeys.entries() });
      void qc.invalidateQueries({ queryKey: watchKeys.progressAllAny() });
      void qc.invalidateQueries({ queryKey: watchKeys.timeline() });
    },
    [qc],
  );
}
