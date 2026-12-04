import { useQuery } from '@tanstack/react-query';

import { fetchEntries } from '../watch/api';
import { friendKeys } from './friendKeys';
import { useClient } from '../clientContext';

/** A Friend's Watch Entries, for their screen. */
export function useFriendEntries(friendId: string | undefined) {
  const client = useClient();
  return useQuery({
    queryKey: friendKeys.entries(friendId ?? ''),
    queryFn: () => fetchEntries(client, friendId as string),
    enabled: !!friendId,
  });
}
