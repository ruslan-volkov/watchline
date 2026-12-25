import type { Client } from './createClient';

export async function handled(client: Client, query: PromiseLike<any>, userId: string) {
  const { data, error } = await client.from('watch_entries').select('*').limit(9);
  const { error: mediaError, data: media } = await client.rpc('due_media');
  const { data: rows } = await client.from('media').select('*').limit(9).throwOnError();
  const { data: rest, ...others } = await query;
  const { error: deleteError } = await client.from('push_tokens').delete().eq('user_id', userId);
  await client.from('push_tokens').delete().eq('user_id', userId).throwOnError();
  // biome-ignore lint/plugin/no-ignored-supabase-error: best effort
  await client.functions.invoke('sync-media');
  client.auth.getSession().then(({ data, error }) => error ?? data.session);
  const { data: listener } = client.auth.onAuthStateChange(() => {});
}

export async function notSupabase(expo: any, react: any, tasks: Promise<void>[]) {
  const token = (await expo.getExpoPushTokenAsync()).data;
  const { data: entries } = react.useWatchEntries();
  await Promise.all(Array.from({ length: 2 }, () => tasks));
  await Array.from({ length: 2 }, () => tasks);
}
