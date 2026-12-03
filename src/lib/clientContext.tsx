import { createContext, useContext, useMemo } from 'react';

import type { Client } from '@/lib/createClient';
import type { Track } from '@/lib/events';

/** Who is signed in, as the hooks need it. */
export interface SignedInUser {
  userId: string;
  /** The profile's IANA time zone, or null until the profile is read. */
  timeZone: string | null;
}

interface ClientValue {
  client: Client;
  /** The Supabase project `client` was built for, for Edge Function addresses. */
  supabaseUrl: string;
  track: Track;
  session: SignedInUser | null;
}

const ClientContext = createContext<ClientValue | undefined>(undefined);

/**
 * What the data hooks get from the app instead of importing it: the Supabase client and
 * its project URL, where analytics events go, and who is signed in. Each app provides it
 * once, near its root.
 */
export function ClientProvider({
  client,
  supabaseUrl,
  track,
  session,
  children,
}: ClientValue & { children: React.ReactNode }) {
  const value = useMemo(
    () => ({ client, supabaseUrl, track, session }),
    [client, supabaseUrl, track, session],
  );
  return <ClientContext.Provider value={value}>{children}</ClientContext.Provider>;
}

function useClientValue(): ClientValue {
  const ctx = useContext(ClientContext);
  if (!ctx) throw new Error('Data hooks must be used within ClientProvider');
  return ctx;
}

/** The Supabase client the app built, for the `api` functions. */
export function useClient(): Client {
  return useClientValue().client;
}

/** The URL of the Supabase project the client talks to. */
export function useSupabaseUrl(): string {
  return useClientValue().supabaseUrl;
}

/** Records an analytics event through the function the app provided. */
export function useAnalytics(): Track {
  return useClientValue().track;
}

/** The signed-in user, or null when signed out. */
export function useSession(): SignedInUser | null {
  return useClientValue().session;
}
