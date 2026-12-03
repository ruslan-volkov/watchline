import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { createClient } from './createClient';

const envSupabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!envSupabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Missing Supabase env vars. Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in .env',
  );
}

/** The Supabase project the app talks to; features build Edge Function addresses from it. */
export const supabaseUrl: string = envSupabaseUrl;

/** The app's one client, handed to the data hooks through ClientProvider. Features not yet
 *  taking the client as a parameter still import it from here (#120 removes that). */
export const supabase = createClient({
  storage: AsyncStorage,
  url: supabaseUrl,
  anonKey: supabaseAnonKey,
});
