import { supabase, supabaseUrl } from '@/lib/supabase';
import { nasWebhookUrl } from './webhook';

/** Gives the user a webhook token if they have none yet; an existing one is kept. */
export async function createNasWebhookToken(userId: string): Promise<void> {
  const { error } = await supabase
    .from('nas_webhook_tokens')
    .upsert({ user_id: userId }, { onConflict: 'user_id', ignoreDuplicates: true });
  if (error) throw error;
}

/** Deletes the user's webhook token, so its address stops working. */
export async function deleteNasWebhookToken(userId: string): Promise<void> {
  const { error } = await supabase.from('nas_webhook_tokens').delete().eq('user_id', userId);
  if (error) throw error;
}

/** The user's webhook address, or null when they have no token. */
export async function fetchNasWebhookUrl(userId: string): Promise<string | null> {
  const { data, error } = await supabase
    .from('nas_webhook_tokens')
    .select('token')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return data?.token ? nasWebhookUrl(supabaseUrl, data.token) : null;
}
