import { useQuery } from '@tanstack/react-query';

import { useClient, useSession } from '../clientContext';
import { fetchEntries } from './api';
import { useWithoutHiddenMedia } from './pendingRemoval';
import { watchKeys } from './watchKeys';
import type { EntryWithMedia } from '@watchline/domain';

const mediaIdOf = (e: EntryWithMedia) => e.media_id;

/** Current user's watch entries (with media). Empty list until authenticated. An entry
 *  whose Remove waits on its Undo toast is left out (useRemoveWithUndo). */
export function useWatchEntries() {
  const client = useClient();
  const userId = useSession()?.userId;
  const select = useWithoutHiddenMedia(mediaIdOf);

  return useQuery<EntryWithMedia[]>({
    queryKey: watchKeys.entries(),
    queryFn: () => fetchEntries(client, userId as string),
    enabled: !!userId,
    select,
  });
}
