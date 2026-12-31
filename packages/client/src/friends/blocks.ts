import type { PublicProfile } from '@watchline/domain';

import type { Client } from '../createClient';
import { READ_PAGE_SIZE, readInPages } from '../readInPages';

export async function blockUser(client: Client, me: string, userId: string): Promise<void> {
  const { error } = await client.from('blocks').insert({ blocker_id: me, blocked_id: userId });
  if (error) throw error;
}

export async function unblockUser(client: Client, me: string, userId: string): Promise<void> {
  const { error } = await client
    .from('blocks')
    .delete()
    .eq('blocker_id', me)
    .eq('blocked_id', userId);
  if (error) throw error;
}

export async function fetchBlockedUsers(
  client: Client,
  pageSize = READ_PAGE_SIZE,
): Promise<PublicProfile[]> {
  const rows = await readInPages(async (from, to) => {
    const { data, error } = await client
      .rpc('blocked_profiles')
      .order('blocked_at', { ascending: false })
      .order('id')
      .range(from, to);
    if (error) throw error;
    return data;
  }, pageSize);
  return rows.map(({ id, username, avatar_url }) => ({ id, username, avatar_url }));
}
