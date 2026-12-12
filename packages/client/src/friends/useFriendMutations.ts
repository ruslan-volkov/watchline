import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useAnalytics, useClient } from '../clientContext';
import {
  acceptFriendRequest,
  notifyFriendAccepted,
  notifySentFriendRequest,
  removeFriendship,
  sendFriendRequest,
} from './api';
import { friendKeys } from './friendKeys';

export function useFriendMutations() {
  const client = useClient();
  const track = useAnalytics();
  const qc = useQueryClient();

  const invalidate = () => qc.invalidateQueries({ queryKey: friendKeys.all });

  const send = useMutation({
    mutationFn: (friendId: string) => sendFriendRequest(client, friendId),
    onSuccess: (sent, friendId) => {
      invalidate();
      track(sent.outcome === 'accepted' ? 'friend_request_accepted' : 'friend_request_sent');
      void notifySentFriendRequest(client, sent, friendId);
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
