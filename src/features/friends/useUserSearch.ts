import { useQuery } from '@tanstack/react-query';

import { searchUsers } from './api';
import type { PublicProfile } from './profile';
import { friendKeys } from './friendKeys';

/** Username search for adding friends (empty query returns nothing). */
export function useUserSearch(query: string) {
  const trimmed = query.trim();
  return useQuery<PublicProfile[]>({
    queryKey: friendKeys.userSearch(trimmed),
    queryFn: () => searchUsers(trimmed),
    enabled: trimmed.length >= 2,
  });
}
