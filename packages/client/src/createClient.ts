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
  detectSessionInUrl?: boolean;
}

export function createClient({
  storage,
  url,
  anonKey,
  detectSessionInUrl = false,
}: ClientConfig): Client {
  return createSupabaseClient<Database>(url, anonKey, {
    auth: {
      storage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl,
    },
  });
}
