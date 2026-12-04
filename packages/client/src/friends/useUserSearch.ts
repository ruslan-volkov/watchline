import { useQuery } from '@tanstack/react-query';

import { useClient } from '../clientContext';
import { searchUsers } from './api';
import { friendKeys } from './friendKeys';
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
