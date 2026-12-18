import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';

import {
  createNotify,
  type PushMessage,
  type PushService,
  type PushStore,
  type PushTicket,
  type Recipient,
} from './notify.ts';
import { readInPages } from './pages.ts';

type RecipientRow = Omit<Recipient, 'language'> & { language?: string | null };

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
const EXPO_PUSH_TIMEOUT_MS = 10_000;

export function supabaseStore(admin: SupabaseClient): PushStore {
  return {
    recipients: (userIds, kind) =>
      readInPages(async (from, to) => {
        const { data, error } = await admin
          .rpc('push_recipients', { user_ids: userIds, kind })
          .order('user_id')
          .order('token')
          .range(from, to);
        if (error) throw new Error(`push_recipients failed: ${error.message}`);
        return ((data ?? []) as RecipientRow[]).map(({ user_id, token, language }) => ({
          user_id,
          token,
          language: language === 'en' ? 'en' : 'fr',
        }));
      }),
    async forget(tokens) {
      const { data, error } = await admin.rpc('forget_push_tokens', { tokens });
      if (error) throw new Error(`forget_push_tokens failed: ${error.message}`);
      return (data ?? 0) as number;
    },
  };
}

export function expoPush(deps: { fetch?: typeof fetch; timeoutMs?: number } = {}): PushService {
  const doFetch = deps.fetch ?? fetch;
  const timeoutMs = deps.timeoutMs ?? EXPO_PUSH_TIMEOUT_MS;
  return {
    async send(messages: PushMessage[]): Promise<PushTicket[]> {
      const signal = AbortSignal.timeout(timeoutMs);
      const response = await doFetch(EXPO_PUSH_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(messages),
        signal,
      });
      const payload = await response.json().catch(() => {
        signal.throwIfAborted();
        return null;
      });
      if (!response.ok || !Array.isArray(payload?.data)) {
        throw new Error(
          `Expo answered ${response.status}: ${JSON.stringify(payload?.errors ?? payload)}`,
        );
      }
      if (payload.data.length !== messages.length) {
        throw new Error(
          `Expo answered ${payload.data.length} tickets for ${messages.length} messages`,
        );
      }
      return payload.data as PushTicket[];
    },
  };
}

export function notifier(admin: SupabaseClient) {
  return createNotify({ store: supabaseStore(admin), push: expoPush() });
}
