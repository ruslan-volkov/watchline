import { useQuery } from '@tanstack/react-query';

import { fetchFriendActivity } from './api';
import { friendKeys } from './friendKeys';
import { useClient, useLanguage } from '../clientContext';

export function useFriendEntries(friendId: string | undefined) {
  const client = useClient();
  const language = useLanguage();
  return useQuery({
    queryKey: friendKeys.entries(friendId ?? ''),
    queryFn: () => fetchFriendActivity(client, friendId as string, language),
    enabled: !!friendId,
  });
}
