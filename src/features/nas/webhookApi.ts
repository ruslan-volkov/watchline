import { supabase, supabaseUrl } from '@/lib/supabase';
import { nasWebhookUrl } from './webhook';

// The webhook address holds a credential, so it stays out of React Query, whose
// cache is persisted in clear.

/** The user's webhook address, creating its token on first view; null when there is none. */
export async function fetchNasWebhookUrl(userId: string): Promise<string | null> {
  const { error: upsertError } = await supabase
    .from('nas_webhook_tokens')
    .upsert({ user_id: userId }, { onConflict: 'user_id', ignoreDuplicates: true });
  if (upsertError) throw upsertError;
  const { data, error } = await supabase
    .from('nas_webhook_tokens')
    .select('token')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return data?.token ? nasWebhookUrl(supabaseUrl, data.token) : null;
}

/** Replaces the user's webhook token, so the old address stops working, and returns the new address. */
export async function regenerateNasWebhookUrl(userId: string): Promise<string | null> {
  const { error } = await supabase.from('nas_webhook_tokens').delete().eq('user_id', userId);
  if (error) throw error;
  return fetchNasWebhookUrl(userId);
}
