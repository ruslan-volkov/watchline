import type { Client } from '../createClient';
import { READ_PAGE_SIZE, readInPages } from '../readInPages';
import { inLanguage, type Language } from '../language/inLanguage';
import type {
  ActivityEntry,
  Enums,
  FriendshipWith,
  PublicProfile,
  Tables,
} from '@watchline/domain';

export type FriendProfile = PublicProfile & Pick<Tables<'profiles'>, 'activity_visible'>;
export type FriendshipRow = Tables<'friendships'>;

async function notifyBestEffort(
  client: Client,
  fn: string,
  body: Record<string, string>,
): Promise<void> {
  try {
    // biome-ignore lint/plugin/no-ignored-supabase-error: best effort, the friendship is saved whether or not the push goes out
    await client.functions.invoke(fn, { body });
  } catch (_e) {}
}

export function notifyFriendRequest(client: Client, addresseeId: string): Promise<void> {
  return notifyBestEffort(client, 'notify-friend-request', { addresseeId });
}

export function notifyFriendAccepted(client: Client, friendshipId: string): Promise<void> {
  return notifyBestEffort(client, 'notify-friend-accepted', { friendshipId });
}

export type FriendshipWithProfiles = FriendshipRow & FriendshipWith<FriendProfile>;

export async function searchUsers(client: Client, q: string): Promise<PublicProfile[]> {
  const { data, error } = await client.rpc('search_profiles', { q });
  if (error) throw error;
  return (data ?? []) as PublicProfile[];
}

const FRIENDSHIP_SELECT =
  '*, requester:profiles!friendships_user_id_fkey(id,username,avatar_url,activity_visible), addressee:profiles!friendships_friend_id_fkey(id,username,avatar_url,activity_visible)';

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

export type FriendRequestOutcome = Enums<'friend_request_outcome'>;

export interface SentFriendRequest {
  outcome: FriendRequestOutcome;
  friendshipId: string;
}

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

type ActivityEntryRow = Omit<ActivityEntry, 'media'> & {
  media: ActivityEntry['media'] & { title_en: string | null };
};

export async function fetchFriendActivity(
  client: Client,
  friendId: string,
  language: Language,
  pageSize = READ_PAGE_SIZE,
): Promise<ActivityEntry[]> {
  const rows = await readInPages(async (from, to) => {
    const { data, error } = await client
      .from('watch_entries')
      .select(
        'id, user_id, status, rating, last_activity_at, media(tmdb_id, media_type, title, title_en, poster_path)',
      )
      .eq('user_id', friendId)
      .order('id')
      .range(from, to);
    if (error) throw error;
    return data as ActivityEntryRow[];
  }, pageSize);
  return rows
    .map(({ media: { title_en, ...media }, ...entry }) => ({
      ...entry,
      media: { ...media, title: inLanguage(language, media.title, title_en) },
    }))
    .sort(byNewestActivity);
}

export async function fetchFriendsWatching(
  client: Client,
  language: Language,
  pageSize = READ_PAGE_SIZE,
): Promise<ActivityEntry[]> {
  const rows = await readInPages(async (from, to) => {
    const { data, error } = await client.rpc('friends_watching').order('user_id').range(from, to);
    if (error) throw error;
    return data;
  }, pageSize);
  return rows.map(({ tmdb_id, media_type, title, title_en, poster_path, ...entry }) => ({
    ...entry,
    media: { tmdb_id, media_type, title: inLanguage(language, title, title_en), poster_path },
  }));
}
