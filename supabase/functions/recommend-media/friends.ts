// Who the caller may send to: their Accepted Friends. Kept free of Deno APIs so Jest can
// test it.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';

import { readInPages } from '../_shared/pages.ts';

interface FriendshipEnds {
  user_id: string;
  friend_id: string;
}

/**
 * The caller's Accepted Friends, from either side of the Friendship; none when they can't
 * be read, so a failed read refuses every recipient rather than letting one through. Read
 * in pages ordered by `id`, so a Friend past max_rows is not refused.
 */
export async function acceptedFriendIds(
  admin: SupabaseClient,
  userId: string,
): Promise<Set<string>> {
  try {
    const rows = await readInPages(async (from, to) => {
      const { data, error } = await admin
        .from('friendships')
        .select('user_id, friend_id')
        .eq('status', 'accepted')
        .or(`user_id.eq.${userId},friend_id.eq.${userId}`)
        .order('id')
        .range(from, to);
      if (error) throw error;
      return (data ?? []) as FriendshipEnds[];
    });
    return new Set(rows.map((f) => (f.user_id === userId ? f.friend_id : f.user_id)));
  } catch (error) {
    console.error('recommend-media: could not read the friends', error);
    return new Set();
  }
}
