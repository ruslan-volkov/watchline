import { createClient, type SessionStorage } from '@watchline/client';

import { analytics } from './webAnalytics';

const browserStorage: SessionStorage = {
  getItem: async (key) => localStorage.getItem(key),
  setItem: async (key, value) => localStorage.setItem(key, value),
  removeItem: async (key) => localStorage.removeItem(key),
};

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

export const supabase = supabaseConfig(import.meta.env);

export const client = createClient({
  storage: browserStorage,
  analyticsConsent: analytics.enabled,
  ...supabase,
});
