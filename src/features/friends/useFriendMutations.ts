import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useAuth } from '@/contexts/AuthContext';
import { track } from '@/lib/analytics';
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
  const { session } = useAuth();
  const qc = useQueryClient();
  const me = session?.user.id;

  // The whole feature, so an Unfriend also refreshes that Friend's open screen.
  const invalidate = () => qc.invalidateQueries({ queryKey: friendKeys.all });

  const send = useMutation({
    mutationFn: (friendId: string) => sendFriendRequest(me as string, friendId),
    onSuccess: (_result, friendId) => {
      invalidate();
      track('friend_request_sent');
      void notifyFriendRequest(friendId);
    },
  });

  const accept = useMutation({
    mutationFn: (friendshipId: string) => acceptFriendRequest(friendshipId),
    onSuccess: (_result, friendshipId) => {
      invalidate();
      track('friend_request_accepted');
      void notifyFriendAccepted(friendshipId);
    },
  });

  const remove = useMutation({
    mutationFn: (friendshipId: string) => removeFriendship(friendshipId),
    onSuccess: invalidate,
  });

  return { send, accept, remove };
}
