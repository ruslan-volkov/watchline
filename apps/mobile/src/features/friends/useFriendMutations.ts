import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useAnalytics, useClient, useSession } from '@/lib/clientContext';
import {
  acceptFriendRequest,
  notifyFriendAccepted,
  notifyFriendRequest,
  removeFriendship,
  sendFriendRequest,
} from './api';
import { friendKeys } from './friendKeys';

/** Send / accept / remove friendships; all refresh every Friends screen. */
export function useFriendMutations() {
  const client = useClient();
  const me = useSession()?.userId;
  const track = useAnalytics();
  const qc = useQueryClient();

  // The whole feature, so an Unfriend also refreshes that Friend's open screen.
  const invalidate = () => qc.invalidateQueries({ queryKey: friendKeys.all });

  const send = useMutation({
    mutationFn: (friendId: string) => sendFriendRequest(client, me as string, friendId),
    onSuccess: (_result, friendId) => {
      invalidate();
      track('friend_request_sent');
      void notifyFriendRequest(client, friendId);
    },
  });

  const accept = useMutation({
    mutationFn: (friendshipId: string) => acceptFriendRequest(client, friendshipId),
    onSuccess: (_result, friendshipId) => {
      invalidate();
      track('friend_request_accepted');
      void notifyFriendAccepted(client, friendshipId);
    },
  });

  const remove = useMutation({
    mutationFn: (friendshipId: string) => removeFriendship(client, friendshipId),
    onSuccess: invalidate,
  });

  return { send, accept, remove };
}
