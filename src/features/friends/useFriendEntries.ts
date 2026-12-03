import { useQuery } from '@tanstack/react-query';

import { fetchEntries } from '@/features/watch/api';
import { useClient } from '@/lib/clientContext';
import { friendKeys } from './friendKeys';

/** A Friend's Watch Entries, for their screen. */
export function useFriendEntries(friendId: string | undefined) {
  const client = useClient();
  return useQuery({
    queryKey: friendKeys.entries(friendId ?? ''),
    queryFn: () => fetchEntries(client, friendId as string),
    enabled: !!friendId,
  });
}
