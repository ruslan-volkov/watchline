import { createClient as createSupabaseClient, type SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@watchline/domain';

/** The typed Supabase client the `api` functions read and write through. */
export type Client = SupabaseClient<Database>;

/** Where the client keeps the session between launches: AsyncStorage on mobile,
 *  `localStorage` wrapped in promises on the web. */
export interface SessionStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

interface ClientConfig {
  storage: SessionStorage;
  url: string;
  anonKey: string;
  /** Whether the client signs in from a session in the page address, as an e-mail link
   *  lands on the web. Off unless asked for: the phone has no page address. */
  detectSessionInUrl?: boolean;
}

/** Builds the Supabase client from what the app hands it, reading nothing from the
 *  environment. */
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
