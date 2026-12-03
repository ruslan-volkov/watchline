import type { Client } from '@/lib/createClient';
import { nasWebhookUrl } from './webhook';

/** Gives the user a webhook token if they have none yet; an existing one is kept. */
export async function createNasWebhookToken(client: Client, userId: string): Promise<void> {
  const { error } = await client
    .from('nas_webhook_tokens')
    .upsert({ user_id: userId }, { onConflict: 'user_id', ignoreDuplicates: true });
  if (error) throw error;
}

/** Deletes the user's webhook token, so its address stops working. */
export async function deleteNasWebhookToken(client: Client, userId: string): Promise<void> {
  const { error } = await client.from('nas_webhook_tokens').delete().eq('user_id', userId);
  if (error) throw error;
}

/** The user's webhook address on the Supabase project at `supabaseUrl`, or null when they
 *  have no token. */
export async function fetchNasWebhookUrl(
  client: Client,
  supabaseUrl: string,
  userId: string,
): Promise<string | null> {
  const { data, error } = await client
    .from('nas_webhook_tokens')
    .select('token')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return data?.token ? nasWebhookUrl(supabaseUrl, data.token) : null;
}
