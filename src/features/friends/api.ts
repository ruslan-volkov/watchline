import type { Client } from '@/lib/createClient';
import type { Tables } from '@/types/db';
import type { PublicProfile } from './profile';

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

/** A friendship with both linked profiles resolved (requester = user_id side). */
export interface FriendshipWithProfiles extends FriendshipRow {
  requester: FriendProfile | null;
  addressee: FriendProfile | null;
}

/** One line of a friend's passive activity ("Regarde …"). */
export interface FriendActivity {
  user_id: string;
  title: string;
  tmdb_id: number;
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
 * Latest "watching" title per friend. RLS only returns rows for accepted friends
 * whose activity_visible is true, so hidden friends simply yield nothing.
 */
export async function fetchFriendActivity(
  client: Client,
  friendIds: string[],
): Promise<FriendActivity[]> {
  if (friendIds.length === 0) return [];
  const { data, error } = await client
    .from('watch_entries')
    .select('user_id, updated_at, media(title, tmdb_id)')
    .in('user_id', friendIds)
    .eq('status', 'watching')
    .order('updated_at', { ascending: false });
  if (error) throw error;

  const seen = new Set<string>();
  const out: FriendActivity[] = [];
  for (const row of (data ?? []) as {
    user_id: string;
    media: { title: string; tmdb_id: number } | null;
  }[]) {
    if (!row.media || seen.has(row.user_id)) continue;
    seen.add(row.user_id);
    out.push({ user_id: row.user_id, title: row.media.title, tmdb_id: row.media.tmdb_id });
  }
  return out;
}
