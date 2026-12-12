import { useMemo } from 'react';

import { useClient, useSupabaseUrl } from '../clientContext';
import { createNasWebhookToken, deleteNasWebhookToken, fetchNasWebhookUrl } from './webhookApi';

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
