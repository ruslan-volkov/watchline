import { useQuery } from '@tanstack/react-query';

import { useClient } from '@/lib/clientContext';
import { searchUsers } from './api';
import type { PublicProfile } from '@watchline/domain';
import { friendKeys } from './friendKeys';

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
