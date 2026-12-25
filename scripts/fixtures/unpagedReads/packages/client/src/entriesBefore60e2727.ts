import type { Client } from './createClient';

export async function fetchEntries(client: Client, userId: string) {
  const { data, error } = await client
    .from('watch_entries')
    .select('*, media(*)')
    .eq('user_id', userId)
    .order('last_activity_at', { ascending: false });
  if (error) throw error;
  return data;
}
