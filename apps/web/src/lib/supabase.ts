import { createClient, type SessionStorage } from '@watchline/client';

/** The browser's `localStorage`, behind the promise-based storage the client takes. */
const browserStorage: SessionStorage = {
  getItem: async (key) => localStorage.getItem(key),
  setItem: async (key, value) => localStorage.setItem(key, value),
  removeItem: async (key) => localStorage.removeItem(key),
};

/** The Supabase project this build talks to, from the Vite env of its environment. */
function supabaseConfig(env: ImportMetaEnv) {
  const url = env.VITE_SUPABASE_URL;
  const anonKey = env.VITE_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new Error(
      'Missing Supabase env vars. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (apps/web/.env.example).',
    );
  }
  return { url, anonKey };
}

/** The Supabase project this build talks to. */
export const supabase = supabaseConfig(import.meta.env);

/** The web's one Supabase client (ADR 0006). */
export const client = createClient({ storage: browserStorage, ...supabase });
