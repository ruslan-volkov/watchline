import type { Client } from './createClient';

export async function fetchProfile(client: Client, userId: string) {
  const { data } = await client.from('profiles').select('*').eq('id', userId).maybeSingle();
  return data ?? null;
}
