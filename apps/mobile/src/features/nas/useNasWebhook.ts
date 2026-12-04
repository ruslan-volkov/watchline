import { useMemo } from 'react';

import { useClient, useSupabaseUrl } from '@/lib/clientContext';
import {
  createNasWebhookToken,
  deleteNasWebhookToken,
  fetchNasWebhookUrl,
} from '@watchline/client';

/**
 * The webhook token actions for the NAS screen, bound to the app's client and its project.
 * Plain calls, not queries (ADR 0008).
 */
export function useNasWebhook() {
  const client = useClient();
  const supabaseUrl = useSupabaseUrl();
  return useMemo(
    () => ({
      createToken: (userId: string) => createNasWebhookToken(client, userId),
      deleteToken: (userId: string) => deleteNasWebhookToken(client, userId),
      fetchUrl: (userId: string) => fetchNasWebhookUrl(client, supabaseUrl, userId),
    }),
    [client, supabaseUrl],
  );
}
