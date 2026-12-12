import type { Tables } from '../db';

/**
 * A friendship row with both people's profiles embedded. Either profile is null
 * whenever RLS declines to hand it over.
 */
export type FriendshipWith<P> = Pick<Tables<'friendships'>, 'user_id' | 'friend_id'> & {
  requester: P | null;
  addressee: P | null;
};

export function otherUserId(friendship: FriendshipWith<unknown>, meId: string | undefined): string {
  return friendship.user_id === meId ? friendship.friend_id : friendship.user_id;
}

export function otherProfile<P>(friendship: FriendshipWith<P>, meId: string | undefined): P | null {
  return friendship.user_id === meId ? friendship.addressee : friendship.requester;
}
