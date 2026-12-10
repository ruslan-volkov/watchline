import type { Client } from '../createClient';
import { READ_PAGE_SIZE, readInPages } from '../readInPages';
import type {
  ActivityEntry,
  Enums,
  FriendshipWith,
  PublicProfile,
  Tables,
} from '@watchline/domain';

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

/** Discovery via SECURITY DEFINER RPC (username match, excludes self). */
export async function searchUsers(client: Client, q: string): Promise<PublicProfile[]> {
  const { data, error } = await client.rpc('search_profiles', { q });
  if (error) throw error;
  return (data ?? []) as PublicProfile[];
}

const FRIENDSHIP_SELECT =
  '*, requester:profiles!friendships_user_id_fkey(id,username,avatar_url,activity_visible), addressee:profiles!friendships_friend_id_fkey(id,username,avatar_url,activity_visible)';

/**
 * All friendships involving the current user, with both profiles embedded, oldest first.
 * Read in pages ordered by `created_at` then `id`, which no write changes, so none is cut
 * off at max_rows and none is read twice.
 */
export async function fetchFriendships(
  client: Client,
  pageSize = READ_PAGE_SIZE,
): Promise<FriendshipWithProfiles[]> {
  return readInPages(async (from, to) => {
    const { data, error } = await client
      .from('friendships')
      .select(FRIENDSHIP_SELECT)
      .order('created_at')
      .order('id')
      .range(from, to);
    if (error) throw error;
    return data as unknown as FriendshipWithProfiles[];
  }, pageSize);
}

/** Whether sending made a new Friend Request, or Accepted the friend's one to you. */
export type FriendRequestOutcome = Enums<'friend_request_outcome'>;

export interface SentFriendRequest {
  outcome: FriendRequestOutcome;
  friendshipId: string;
}

/**
 * Send a Friend Request. When the friend has already sent you one, the database
 * Accepts theirs instead (see Accept in GLOSSARY.md).
 */
export async function sendFriendRequest(
  client: Client,
  friendId: string,
): Promise<SentFriendRequest> {
  const { data, error } = await client.rpc('send_friend_request', { p_friend_id: friendId });
  if (error) throw error;
  const [row] = data;
  if (!row) throw new Error('send_friend_request returned no row');
  return { outcome: row.outcome, friendshipId: row.friendship_id };
}

/** Tell the friend what sending did: a request is waiting, or theirs was Accepted. */
export function notifySentFriendRequest(
  client: Client,
  sent: SentFriendRequest,
  friendId: string,
): Promise<void> {
  return sent.outcome === 'accepted'
    ? notifyFriendAccepted(client, sent.friendshipId)
    : notifyFriendRequest(client, friendId);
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

/** Newest `last_activity_at` first. PostgREST writes the timestamps as ISO strings in UTC,
 *  which sort as text. */
function byNewestActivity(a: ActivityEntry, b: ActivityEntry): number {
  if (a.last_activity_at === b.last_activity_at) return 0;
  return a.last_activity_at > b.last_activity_at ? -1 : 1;
}

/**
 * A Friend's Activity for their screen, newest first by `last_activity_at` (docs/adr/0011).
 * Read in pages ordered by `id`, which no write changes: `last_activity_at` moves as the
 * Friend Marks episodes, so ordering the pages on it could skip an entry or read one twice.
 */
export async function fetchFriendActivity(
  client: Client,
  friendId: string,
  pageSize = READ_PAGE_SIZE,
): Promise<ActivityEntry[]> {
  const rows = await readInPages(async (from, to) => {
    const { data, error } = await client
      .from('watch_entries')
      .select(
        'id, user_id, status, rating, last_activity_at, media(tmdb_id, media_type, title, poster_path)',
      )
      .eq('user_id', friendId)
      .order('id')
      .range(from, to);
    if (error) throw error;
    return data as ActivityEntry[];
  }, pageSize);
  return rows.sort(byNewestActivity);
}

/**
 * Each accepted Friend's latest Watching entry, at most one per Friend, for the « Regarde … »
 * line. friends_watching (0050) picks it in the database and names its columns as
 * fetchFriendActivity does (docs/adr/0011). One row per Friend still grows with the Friends
 * list, so it is read in pages on `user_id`, unique in the answer.
 */
export async function fetchFriendsWatching(
  client: Client,
  pageSize = READ_PAGE_SIZE,
): Promise<ActivityEntry[]> {
  const rows = await readInPages(async (from, to) => {
    const { data, error } = await client.rpc('friends_watching').order('user_id').range(from, to);
    if (error) throw error;
    return data;
  }, pageSize);
  return rows.map(({ tmdb_id, media_type, title, poster_path, ...entry }) => ({
    ...entry,
    media: { tmdb_id, media_type, title, poster_path },
  }));
}
