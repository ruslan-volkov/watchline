import type { Client } from '../createClient';
import type { FriendshipWith, PublicProfile, Tables, WatchStatus } from '@watchline/domain';

/**
 * A linked user's profile. Beyond the public fields it carries their sharing
 * choice, so a screen can say "doesn't share" instead of inferring it from an
 * empty list. Only readable for friends and pending requests (profiles RLS).
 */
export type FriendProfile = PublicProfile & Pick<Tables<'profiles'>, 'activity_visible'>;
export type FriendshipRow = Tables<'friendships'>;

/**
 * Ping a friend's devices about a friendship event. Best effort: the row is
 * already written, so a failed notification must never read as a failed action.
 */
async function notify(client: Client, fn: string, body: Record<string, string>): Promise<void> {
  try {
    await client.functions.invoke(fn, { body });
  } catch (_e) {
    // A missed notification is not worth failing the action over.
  }
}

/** Tell the addressee that a request is waiting for them. */
export function notifyFriendRequest(client: Client, addresseeId: string): Promise<void> {
  return notify(client, 'notify-friend-request', { addresseeId });
}

/** Tell the requester that their request was accepted. */
export function notifyFriendAccepted(client: Client, friendshipId: string): Promise<void> {
  return notify(client, 'notify-friend-accepted', { friendshipId });
}

/** A friendship row with both linked profiles resolved (requester = user_id side). */
export type FriendshipWithProfiles = FriendshipRow & FriendshipWith<FriendProfile>;

/** One title in a Friend's Activity (docs/adr/0011). */
export interface Activity {
  id: string;
  user_id: string;
  status: WatchStatus;
  rating: number | null;
  /** The latest Mark, Unmark or Status change. */
  last_activity_at: string;
  media: Pick<Tables<'media'>, 'tmdb_id' | 'media_type' | 'title' | 'poster_path'>;
}

/** Discovery via SECURITY DEFINER RPC (username match, excludes self). */
export async function searchUsers(client: Client, q: string): Promise<PublicProfile[]> {
  const { data, error } = await client.rpc('search_profiles', { q });
  if (error) throw error;
  return (data ?? []) as PublicProfile[];
}

/** All friendships involving the current user, with both profiles embedded. */
export async function fetchFriendships(client: Client): Promise<FriendshipWithProfiles[]> {
  const { data, error } = await client
    .from('friendships')
    .select(
      '*, requester:profiles!friendships_user_id_fkey(id,username,avatar_url,activity_visible), addressee:profiles!friendships_friend_id_fkey(id,username,avatar_url,activity_visible)',
    );
  if (error) throw error;
  return (data ?? []) as unknown as FriendshipWithProfiles[];
}

export async function sendFriendRequest(
  client: Client,
  meId: string,
  friendId: string,
): Promise<void> {
  const { error } = await client
    .from('friendships')
    .insert({ user_id: meId, friend_id: friendId, status: 'pending' });
  if (error) throw error;
}

export async function acceptFriendRequest(client: Client, friendshipId: string): Promise<void> {
  const { error } = await client
    .from('friendships')
    .update({ status: 'accepted' })
    .eq('id', friendshipId);
  if (error) throw error;
}

/** Used for decline, cancel outgoing, and un-friend — all a row delete. */
export async function removeFriendship(client: Client, friendshipId: string): Promise<void> {
  const { error } = await client.from('friendships').delete().eq('id', friendshipId);
  if (error) throw error;
}

/** The most titles one Activity read returns, most recently watched kept. */
export const ACTIVITY_LIMIT = 500;

/**
 * Friends' Activity, most recently watched first, up to `ACTIVITY_LIMIT`
 * titles, optionally only those with one of `statuses`. The read rules leave
 * out whatever a Friend may not see, so a Friend hiding their Activity yields
 * nothing.
 */
export async function fetchActivity(
  client: Client,
  friendIds: readonly string[],
  statuses?: readonly WatchStatus[],
): Promise<Activity[]> {
  if (friendIds.length === 0) return [];
  let query = client
    .from('watch_entries')
    .select(
      'id, user_id, status, rating, last_activity_at, media(tmdb_id, media_type, title, poster_path)',
    )
    .in('user_id', friendIds);
  if (statuses) query = query.in('status', statuses);
  const { data, error } = await query
    .order('last_activity_at', { ascending: false })
    .limit(ACTIVITY_LIMIT);
  if (error) throw error;
  return data ?? [];
}
