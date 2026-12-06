import { useQuery } from '@tanstack/react-query';
import { latestActivity, NOW_WATCHING, otherProfile, otherUserId } from '@watchline/domain';
import { useMemo } from 'react';

import { useClient, useSession } from '../clientContext';
import {
  fetchActivity,
  fetchFriendships,
  type FriendProfile,
  type FriendshipWithProfiles,
} from './api';
import { friendKeys } from './friendKeys';

export interface AcceptedFriend {
  friendship: FriendshipWithProfiles;
  profile: FriendProfile | null;
}

/** Where someone already stands with the signed-in user. */
export type FriendRelation = 'friend' | 'incoming' | 'outgoing';

/** Everything known about one other user, keyed by their id in `links`. */
export interface FriendLink {
  relation: FriendRelation;
  profile: FriendProfile | null;
}

/** Derives accepted friends, incoming/outgoing requests, and passive activity. */
export function useFriends() {
  const client = useClient();
  const me = useSession()?.userId;

  const query = useQuery({
    queryKey: friendKeys.friendships(),
    queryFn: () => fetchFriendships(client),
    enabled: !!me,
  });

  const friendships = useMemo(() => query.data ?? [], [query.data]);

  const acceptedFriends = useMemo<AcceptedFriend[]>(
    () =>
      friendships
        .filter((f) => f.status === 'accepted')
        .map((f) => ({ friendship: f, profile: otherProfile(f, me) })),
    [friendships, me],
  );

  const incoming = useMemo(
    () => friendships.filter((f) => f.status === 'pending' && f.friend_id === me),
    [friendships, me],
  );

  const outgoing = useMemo(
    () => friendships.filter((f) => f.status === 'pending' && f.user_id === me),
    [friendships, me],
  );

  /** Answers "who is this person to me?" for any user id. */
  const links = useMemo(() => {
    const map = new Map<string, FriendLink>();
    for (const f of friendships) {
      const relation: FriendRelation =
        f.status === 'accepted' ? 'friend' : f.friend_id === me ? 'incoming' : 'outgoing';
      map.set(otherUserId(f, me), { relation, profile: otherProfile(f, me) });
    }
    return map;
  }, [friendships, me]);

  const friendIds = useMemo(
    () => acceptedFriends.map((a) => a.profile?.id).filter(Boolean) as string[],
    [acceptedFriends],
  );

  const activityQuery = useQuery({
    queryKey: friendKeys.activity(friendIds),
    queryFn: () => fetchActivity(client, friendIds, NOW_WATCHING),
    enabled: friendIds.length > 0,
  });

  /** Each Friend's « Regarde … » title: their most recently watched Watching one. */
  const watchingTitleByUser = useMemo(() => {
    const titles = new Map<string, string>();
    for (const [userId, row] of latestActivity(activityQuery.data ?? [])) {
      titles.set(userId, row.media.title);
    }
    return titles;
  }, [activityQuery.data]);

  return {
    isLoading: query.isLoading,
    me,
    acceptedFriends,
    incoming,
    outgoing,
    links,
    watchingTitleByUser,
  };
}
