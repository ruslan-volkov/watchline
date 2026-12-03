import { useQuery } from '@tanstack/react-query';

import { useSession } from '@/lib/clientContext';
import { fetchEntries } from './api';
import type { EntryWithMedia } from './entry';
import { watchKeys } from './watchKeys';

/** Current user's watch entries (with media). Empty list until authenticated. */
export function useWatchEntries() {
  const userId = useSession()?.userId;

  return useQuery<EntryWithMedia[]>({
    queryKey: watchKeys.entries(),
    queryFn: () => fetchEntries(userId as string),
    enabled: !!userId,
  });
}
