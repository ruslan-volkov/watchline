import { useQuery } from '@tanstack/react-query';
import { useCallback } from 'react';

import { useClient, useSession } from '../clientContext';
import { fetchEntries } from './api';
import { useHiddenMedia } from './pendingRemoval';
import { watchKeys } from './watchKeys';
import type { EntryWithMedia } from '@watchline/domain';

/** Current user's watch entries (with media). Empty list until authenticated. An entry
 *  whose Remove waits on its Undo toast is left out (useRemoveWithUndo). */
export function useWatchEntries() {
  const client = useClient();
  const userId = useSession()?.userId;
  const hidden = useHiddenMedia();
  const select = useCallback(
    (entries: EntryWithMedia[]) =>
      hidden.size ? entries.filter((e) => !hidden.has(e.media_id)) : entries,
    [hidden],
  );

  return useQuery<EntryWithMedia[]>({
    queryKey: watchKeys.entries(),
    queryFn: () => fetchEntries(client, userId as string),
    enabled: !!userId,
    select,
  });
}
