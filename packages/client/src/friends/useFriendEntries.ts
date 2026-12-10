import { useQuery } from '@tanstack/react-query';

import { fetchFriendActivity } from './api';
import { friendKeys } from './friendKeys';
import { useClient } from '../clientContext';

/** A Friend's Activity, for their screen: never your own entries' query. */
export function useFriendEntries(friendId: string | undefined) {
  const client = useClient();
  return useQuery({
    queryKey: friendKeys.entries(friendId ?? ''),
    queryFn: () => fetchFriendActivity(client, friendId as string),
    enabled: !!friendId,
  });
}
