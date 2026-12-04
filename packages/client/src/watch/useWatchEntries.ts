import { useQuery } from '@tanstack/react-query';

import { useClient, useSession } from '../clientContext';
import { fetchEntries } from './api';
import { watchKeys } from './watchKeys';
import type { EntryWithMedia } from '@watchline/domain';

/** Current user's watch entries (with media). Empty list until authenticated. */
export function useWatchEntries() {
  const client = useClient();
  const userId = useSession()?.userId;

  return useQuery<EntryWithMedia[]>({
    queryKey: watchKeys.entries(),
    queryFn: () => fetchEntries(client, userId as string),
    enabled: !!userId,
  });
}
