import { useQuery } from '@tanstack/react-query';

import { useClient, useSession } from '@/lib/clientContext';
import { fetchEntries, watchKeys } from '@watchline/client';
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
