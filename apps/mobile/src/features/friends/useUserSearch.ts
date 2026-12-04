import { useQuery } from '@tanstack/react-query';

import { useClient } from '@/lib/clientContext';
import { searchUsers, friendKeys } from '@watchline/client';
import type { PublicProfile } from '@watchline/domain';

/** Username search for adding friends (empty query returns nothing). */
export function useUserSearch(query: string) {
  const client = useClient();
  const trimmed = query.trim();
  return useQuery<PublicProfile[]>({
    queryKey: friendKeys.userSearch(trimmed),
    queryFn: () => searchUsers(client, trimmed),
    enabled: trimmed.length >= 2,
  });
}
