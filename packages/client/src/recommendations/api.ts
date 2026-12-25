import type { Client } from '../createClient';
import { READ_PAGE_SIZE, readInPages } from '../readInPages';
import { type Language, mediaInLanguage } from '../language/inLanguage';
import type { RecommendationWithDetails } from '@watchline/domain';

const RECOMMENDATION_SELECT =
  '*, media(*), sender:profiles!recommendations_sender_id_fkey(id,username,avatar_url), recipient:profiles!recommendations_recipient_id_fkey(id,username,avatar_url), inbox:recommendation_inbox(seen_at,dismissed_at)';

export async function fetchRecommendations(
  client: Client,
  language: Language,
  pageSize = READ_PAGE_SIZE,
): Promise<RecommendationWithDetails[]> {
  const rows = await readInPages(async (from, to) => {
    const { data, error } = await client
      .from('recommendations')
      .select(RECOMMENDATION_SELECT)
      .order('id')
      .range(from, to);
    if (error) throw error;
    return data as unknown as RecommendationWithDetails[];
  }, pageSize);
  return rows.map((row) => ({ ...row, media: mediaInLanguage(row.media, language) }));
}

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
    .update({
      // biome-ignore lint/plugin/no-clock-read: only written down, nothing here decides by it (#50)
      seen_at: new Date().toISOString(),
    })
    .is('seen_at', null);
  if (error) throw error;
}

export async function dismissRecommendation(
  client: Client,
  recommendationId: string,
): Promise<void> {
  const { error } = await client
    .from('recommendation_inbox')
    .update({
      // biome-ignore lint/plugin/no-clock-read: only written down, nothing here decides by it (#50)
      dismissed_at: new Date().toISOString(),
    })
    .eq('recommendation_id', recommendationId);
  if (error) throw error;
}

export async function markAdded(client: Client, recommendationId: string): Promise<void> {
  const { error } = await client
    .from('recommendations')
    .update({
      // biome-ignore lint/plugin/no-clock-read: only written down, nothing here decides by it (#50)
      added_at: new Date().toISOString(),
    })
    .eq('id', recommendationId);
  if (error) throw error;
}
