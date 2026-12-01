import { useQuery } from '@tanstack/react-query';

import { fetchEntries } from '@/features/watch/api';
import { friendKeys } from './friendKeys';

/** A Friend's Watch Entries, for their screen. */
export function useFriendEntries(friendId: string | undefined) {
  return useQuery({
    queryKey: friendKeys.entries(friendId ?? ''),
    queryFn: () => fetchEntries(friendId as string),
    enabled: !!friendId,
  });
}
