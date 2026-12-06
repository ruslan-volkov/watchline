import { useQuery } from '@tanstack/react-query';
import { friendShelves } from '@watchline/domain';

import { fetchActivity } from './api';
import { friendKeys } from './friendKeys';
import { useClient } from '../clientContext';

/** One Friend's Activity, sorted onto their screen's shelves. */
export function useFriendActivity(friendId: string | undefined) {
  const client = useClient();
  return useQuery({
    queryKey: friendKeys.activityOf(friendId ?? ''),
    queryFn: () => fetchActivity(client, [friendId as string]),
    select: friendShelves,
    enabled: !!friendId,
  });
}
