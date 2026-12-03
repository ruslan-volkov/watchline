import { createClient as createSupabaseClient, type SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@/types/db';

/** The typed Supabase client the `api` functions read and write through. */
export type Client = SupabaseClient<Database>;

/** Where the client keeps the session between launches: AsyncStorage on mobile. */
export interface SessionStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export interface ClientConfig {
  storage: SessionStorage;
  url: string;
  anonKey: string;
}

/**
 * Builds the Supabase client from what the app hands it, reading nothing from the
 * environment. The session is stored under supabase-js's default key for `url`, the key
 * the app used before the factory, so a signed-in User stays signed in across an update.
 */
export function createClient({ storage, url, anonKey }: ClientConfig): Client {
  return createSupabaseClient<Database>(url, anonKey, {
    auth: {
      storage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  });
}
