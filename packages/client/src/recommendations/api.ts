import type { Client } from '@/lib/createClient';
import type { RecommendationWithDetails } from '@watchline/domain';

/** Everything the current user sent or received. */
export async function fetchRecommendations(client: Client): Promise<RecommendationWithDetails[]> {
  const { data, error } = await client
    .from('recommendations')
    .select(
      '*, media(*), sender:profiles!recommendations_sender_id_fkey(id,username,avatar_url), recipient:profiles!recommendations_recipient_id_fkey(id,username,avatar_url), inbox:recommendation_inbox(seen_at,dismissed_at)',
    );
  if (error) throw error;
  return (data ?? []) as unknown as RecommendationWithDetails[];
}

/** Unlike the friend pings, the function writes the row: its failure is the action's. */
async function invokeRecommend(client: Client, body: Record<string, unknown>): Promise<void> {
  const { error } = await client.functions.invoke('recommend-media', { body });
  if (error) throw error;
}

export function sendRecommendation(
  client: Client,
  mediaId: string,
  recipientIds: string[],
  message: string | null,
): Promise<void> {
  return invokeRecommend(client, { mediaId, recipientIds, message });
}

export function nudgeRecommendation(
  client: Client,
  recommendationId: string,
  message: string | null,
): Promise<void> {
  return invokeRecommend(client, { recommendationId, message });
}

/** RLS limits this to the caller's own inbox. */
export async function markAllSeen(client: Client): Promise<void> {
  const { error } = await client
    .from('recommendation_inbox')
    .update({ seen_at: new Date().toISOString() })
    .is('seen_at', null);
  if (error) throw error;
}

export async function dismissRecommendation(
  client: Client,
  recommendationId: string,
): Promise<void> {
  const { error } = await client
    .from('recommendation_inbox')
    .update({ dismissed_at: new Date().toISOString() })
    .eq('recommendation_id', recommendationId);
  if (error) throw error;
}

/** Lets the sender know their recommendation landed. */
export async function markAdded(client: Client, recommendationId: string): Promise<void> {
  const { error } = await client
    .from('recommendations')
    .update({ added_at: new Date().toISOString() })
    .eq('id', recommendationId);
  if (error) throw error;
}
