import { useQuery } from '@tanstack/react-query';

import { fetchActivity } from './api';
import { friendKeys } from './friendKeys';
import { useClient } from '../clientContext';

/** A Friend's Activity, for their screen: never your own entries' query. */
export function useFriendEntries(friendId: string | undefined) {
  const client = useClient();
  return useQuery({
    queryKey: friendKeys.entries(friendId ?? ''),
    queryFn: () => fetchActivity(client, [friendId as string]),
    enabled: !!friendId,
  });
}
