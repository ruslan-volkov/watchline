import type { Client } from './createClient';

export async function ignored(client: Client, query: PromiseLike<any>, userId: string) {
  const { data: entries } = await client.from('watch_entries').select('*').limit(9);
  const { data: media, count } = await client.rpc('due_media');
  const { data: { session } } = await client.auth.getSession();
  const { data: error } = await query;
  const { status, data: rows = [] } = await query;
  const title = (await client.from('media').select('title').single()).data;
  client.auth.getSession().then(({ data }) => data.session);
  await client.from('push_tokens').delete().eq('user_id', userId);
  await client.functions.invoke('sync-media');
  await client.storage.from('avatars').remove([userId]);
  await client.auth.signOut();
}
