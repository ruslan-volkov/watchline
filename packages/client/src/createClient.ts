import { createClient as createSupabaseClient, type SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@watchline/domain';

export type Client = SupabaseClient<Database>;

export interface SessionStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

interface ClientConfig {
  storage: SessionStorage;
  url: string;
  anonKey: string;
  analyticsConsent?: () => boolean;
  detectSessionInUrl?: boolean;
}

export const ANALYTICS_CONSENT_HEADER = 'x-analytics-consent';

export const analyticsConsentValue = (sharesUsage: boolean) => (sharesUsage ? 'yes' : 'no');

function withConsentOnFunctions(url: string, analyticsConsent: () => boolean): typeof fetch {
  const functionsUrl = `${url}/functions/v1/`;
  return (input, init) => {
    if (!String(input instanceof Request ? input.url : input).startsWith(functionsUrl)) {
      return fetch(input, init);
    }
    const headers = new Headers(init?.headers);
    headers.set(ANALYTICS_CONSENT_HEADER, analyticsConsentValue(analyticsConsent()));
    return fetch(input, { ...init, headers });
  };
}

export function createClient({
  storage,
  url,
  anonKey,
  analyticsConsent = () => false,
  detectSessionInUrl = false,
}: ClientConfig): Client {
  return createSupabaseClient<Database>(url, anonKey, {
    global: { fetch: withConsentOnFunctions(url, analyticsConsent) },
    auth: {
      storage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl,
    },
  });
}
