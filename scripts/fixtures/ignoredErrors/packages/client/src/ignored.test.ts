import type { Client } from './createClient';

export async function arrange(client: Client) {
  const { data } = await client.auth.getSession();
  await client.auth.signOut();
  return data;
}
