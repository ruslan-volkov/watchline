import type { SupabaseClient } from '@supabase/supabase-js';

import type { EnvReader } from './env.ts';

export const POSTHOG_PERSONS_HOST = 'https://eu.posthog.com';
const POSTHOG_TIMEOUT_MS = 10_000;
const MOST_PERSONS_PER_REQUEST = 1000;

export interface ErasureQueue {
  queue(userId: string): Promise<void>;
  pending(limit: number): Promise<string[]>;
  complete(userIds: string[]): Promise<void>;
}

export type ErasePersons = (userIds: string[]) => Promise<void>;

export function posthogPersons({
  apiKey,
  projectId,
  fetch: doFetch = fetch,
  timeoutMs = POSTHOG_TIMEOUT_MS,
}: {
  apiKey: string;
  projectId: string;
  fetch?: typeof fetch;
  timeoutMs?: number;
}): ErasePersons {
  const url = `${POSTHOG_PERSONS_HOST}/api/projects/${encodeURIComponent(projectId)}/persons/bulk_delete/`;
  return async (userIds) => {
    const signal = AbortSignal.timeout(timeoutMs);
    const response = await doFetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ distinct_ids: userIds, delete_events: true }),
      signal,
    });
    const answer = await response.text().catch(() => {
      signal.throwIfAborted();
      return '';
    });
    if (!response.ok) {
      throw new Error(
        `PostHog answered ${response.status} to bulk_delete: ${answer.slice(0, 200)}`,
      );
    }
  };
}

const denoEnv: EnvReader = (name) =>
  (globalThis as unknown as { Deno?: { env: { get: EnvReader } } }).Deno?.env.get(name);

export function posthogPersonsFromEnv(read: EnvReader = denoEnv): ErasePersons | null {
  const apiKey = read('POSTHOG_PERSONAL_API_KEY');
  const projectId = read('POSTHOG_PROJECT_ID');
  return apiKey && projectId ? posthogPersons({ apiKey, projectId }) : null;
}

export async function eraseNow(
  userId: string,
  queue: ErasureQueue,
  erase: ErasePersons | null,
): Promise<void> {
  if (!erase) return;
  try {
    await erase([userId]);
    await queue.complete([userId]);
  } catch (error) {
    console.error('analytics erasure: left queued for the retry', error);
  }
}

export async function eraseQueued(
  queue: ErasureQueue,
  erase: ErasePersons | null,
): Promise<{ erased: number }> {
  if (!erase) {
    throw new Error('POSTHOG_PERSONAL_API_KEY or POSTHOG_PROJECT_ID is not set');
  }
  const userIds = await queue.pending(MOST_PERSONS_PER_REQUEST);
  if (userIds.length === 0) return { erased: 0 };
  await erase(userIds);
  await queue.complete(userIds);
  return { erased: userIds.length };
}

export function supabaseErasureQueue(admin: SupabaseClient): ErasureQueue {
  return {
    async queue(userId) {
      const { error } = await admin.rpc('queue_analytics_erasure', { p_user_id: userId });
      if (error) throw new Error(`queue_analytics_erasure failed: ${error.message}`);
    },
    async pending(limit) {
      const { data, error } = await admin.rpc('queued_analytics_erasures', { p_limit: limit });
      if (error) throw new Error(`queued_analytics_erasures failed: ${error.message}`);
      return (data ?? []) as string[];
    },
    async complete(userIds) {
      const { error } = await admin.rpc('complete_analytics_erasures', { p_user_ids: userIds });
      if (error) throw new Error(`complete_analytics_erasures failed: ${error.message}`);
    },
  };
}
