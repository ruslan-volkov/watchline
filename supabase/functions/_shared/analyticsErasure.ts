import type { SupabaseClient } from '@supabase/supabase-js';

import { denoEnv, type EnvReader } from './env.ts';
import { createLog } from './log.ts';

const log = createLog('analytics erasure');

export const POSTHOG_PERSONS_HOST = 'https://eu.posthog.com';
const POSTHOG_TIMEOUT_MS = 10_000;
const MOST_PERSONS_PER_REQUEST = 1000;
const MOST_RETRIES_PER_RUN = 100;
const START_RETRIES_WITHIN_MS = 60_000;
const REJECTED_IDS_STATUSES = [400, 422];

export interface ErasureQueue {
  queue(userId: string): Promise<void>;
  pending(limit: number): Promise<PendingErasures>;
  complete(userIds: string[]): Promise<void>;
  reject(userIds: string[]): Promise<void>;
}

export interface PendingErasures {
  fresh: string[];
  rejected: string[];
}

class RejectedIdsError extends Error {}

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
      const message = `PostHog answered ${response.status} to bulk_delete: ${answer.slice(0, 200)}`;
      throw REJECTED_IDS_STATUSES.includes(response.status)
        ? new RejectedIdsError(message)
        : new Error(message);
    }
  };
}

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
    log.error('left queued for the retry', { error });
  }
}

async function accepts(erase: ErasePersons, userIds: string[]): Promise<boolean> {
  try {
    await erase(userIds);
    return true;
  } catch (error) {
    if (error instanceof RejectedIdsError) return false;
    throw error;
  }
}

export async function eraseQueued(
  queue: ErasureQueue,
  erase: ErasePersons | null,
  now: () => Date = () => new Date(),
): Promise<{ erased: number }> {
  if (!erase) {
    throw new Error('POSTHOG_PERSONAL_API_KEY or POSTHOG_PROJECT_ID is not set');
  }
  const startedAt = now().getTime();
  const { fresh, rejected } = await queue.pending(MOST_PERSONS_PER_REQUEST);
  const erased: string[] = [];
  const refused: string[] = [];
  let oneByOne = rejected;

  const send = async () => {
    if (fresh.length > 0) {
      if (await accepts(erase, fresh)) erased.push(...fresh);
      else oneByOne = [...fresh, ...rejected];
    }
    for (const userId of oneByOne.slice(0, MOST_RETRIES_PER_RUN)) {
      if (now().getTime() - startedAt >= START_RETRIES_WITHIN_MS) return;
      ((await accepts(erase, [userId])) ? erased : refused).push(userId);
    }
  };

  try {
    await send();
  } finally {
    if (erased.length > 0) await queue.complete(erased);
    if (refused.length > 0) await queue.reject(refused);
  }

  const left = fresh.length + rejected.length - erased.length;
  if (left > 0) {
    throw new Error(
      `PostHog rejected ${refused.length} queued erasures sent one by one (${REJECTED_IDS_STATUSES.join(' or ')}): ${left} stay queued`,
    );
  }
  return { erased: erased.length };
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
      const rows = (data ?? []) as { user_id: string; rejected: boolean }[];
      return {
        fresh: rows.filter((row) => !row.rejected).map((row) => row.user_id),
        rejected: rows.filter((row) => row.rejected).map((row) => row.user_id),
      };
    },
    async complete(userIds) {
      const { error } = await admin.rpc('complete_analytics_erasures', { p_user_ids: userIds });
      if (error) throw new Error(`complete_analytics_erasures failed: ${error.message}`);
    },
    async reject(userIds) {
      const { error } = await admin.rpc('reject_analytics_erasures', { p_user_ids: userIds });
      if (error) throw new Error(`reject_analytics_erasures failed: ${error.message}`);
    },
  };
}
