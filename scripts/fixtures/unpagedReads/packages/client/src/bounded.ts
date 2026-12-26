import type { Client } from './createClient';
import { readInPages } from './readInPages';

export async function bounded(client: Client, id: string) {
  const all = await readInPages(async (from, to) => {
    const { data, error } = await client.from('media').select('*').order('id').range(from, to);
    if (error) throw error;
    return data;
  });
  const { data: latest, error } = await client.from('media').select('*').limit(5);
  const one = await client.from('media').select('*').eq('id', id).maybeSingle();
  const other = await client.from('media').select('*').eq('id', id).single();
  const count = await client.from('media').select('*', { count: 'exact', head: true });
  const changed = await client.from('media').update({ title: '' }).eq('id', id).select('id');
  // biome-ignore lint/plugin/no-unpaged-read: one row per service
  const settings = await client.from('nas_settings').select('*').eq('user_id', id);
  return { all, latest, error, one, other, count, changed, settings };
}
