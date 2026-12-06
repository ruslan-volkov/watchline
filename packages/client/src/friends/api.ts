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

/**
 * One title in a Friend's Activity: only what Activity contains (Status,
 * Rating and the Media to show), never the whole Watch Entry, so a column
 * added to Watch Entries later can't reach Friends by accident.
 */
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

/**
 * Friends' Activity: their Watching and Completed titles, most recently
 * watched first. RLS only returns rows of accepted Friends who share their
 * Activity, and never their Paused entries, so hidden Friends yield nothing.
 */
export async function fetchActivity(client: Client, friendIds: string[]): Promise<Activity[]> {
  if (friendIds.length === 0) return [];
  const { data, error } = await client
    .from('watch_entries')
    .select(
      'id, user_id, status, rating, last_activity_at, media(tmdb_id, media_type, title, poster_path)',
    )
    .in('user_id', friendIds)
    .in('status', ['watching', 'completed'])
    .order('last_activity_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}
