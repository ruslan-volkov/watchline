import { useQuery } from '@tanstack/react-query';

import { useClient, useSession } from '../clientContext';
import { fetchBlockedUsers } from './blocks';
import { friendKeys } from './friendKeys';

export function useBlockedUsers() {
  const client = useClient();
  const me = useSession()?.userId;
  return useQuery({
    queryKey: friendKeys.blocked(),
    queryFn: () => fetchBlockedUsers(client),
    enabled: !!me,
  });
}
