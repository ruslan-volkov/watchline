// Production adapters for the shared sender: devices and switches from Supabase, sending
// through Expo. An edge function sends with `notifier(admin)(userIds, kind, message)`.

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

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

/**
 * Reads recipients through push_recipients and forgets devices through forget_push_tokens
 * (0022). Needs a service-role client. A page of users can own more devices than the Data
 * API answers at once, so the devices are read a range at a time.
 */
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
        return (data ?? []) as Recipient[];
      }),
    async forget(tokens) {
      const { data, error } = await admin.rpc('forget_push_tokens', { tokens });
      if (error) throw new Error(`forget_push_tokens failed: ${error.message}`);
      return (data ?? 0) as number;
    },
  };
}

/** Expo's push API. A request Expo refuses as a whole throws; otherwise one ticket per message. */
export const expoPush: PushService = {
  async send(messages: PushMessage[]): Promise<PushTicket[]> {
    const response = await fetch(EXPO_PUSH_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(messages),
    });
    const payload = await response.json().catch(() => null);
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

/** notify() wired to Supabase and Expo. */
export function notifier(admin: SupabaseClient) {
  return createNotify({ store: supabaseStore(admin), push: expoPush });
}
