import { createContext, useContext, useMemo } from 'react';

import type { Enums } from '@watchline/domain';

import type { Track } from './analytics/events';
import type { MediaProvider } from './catalogue/mediaProvider';
import type { Client } from './createClient';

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
  /** The Catalogue the app reads from (createMediaProvider, with the app's TMDB token). */
  catalogue: MediaProvider;
  track: Track;
  session: SignedInUser | null;
  /** The Language the User reads the Catalogue copy in; French when left out. */
  language: Enums<'app_language'>;
  /** Where the hooks read the current moment; the system clock when left out. */
  now: () => Date;
  /** Whether someone with no session becomes a Guest on their first Track (ADR 0007): the
   *  web does, the phone doesn't. False when left out. */
  welcomesGuests: boolean;
}

const systemClock = () => new Date();

const ClientContext = createContext<ClientValue | undefined>(undefined);

/**
 * What the data hooks get from the app instead of importing it: the Supabase client and
 * its project URL, the Catalogue, where analytics events go, who is signed in, and the
 * clock. Each app provides it once, near its root; a test passes `now` to pin the moment.
 */
export function ClientProvider({
  client,
  supabaseUrl,
  catalogue,
  track,
  session,
  language = 'fr',
  now = systemClock,
  welcomesGuests = false,
  children,
}: Omit<ClientValue, 'language' | 'now' | 'welcomesGuests'> &
  Partial<Pick<ClientValue, 'language' | 'now' | 'welcomesGuests'>> & {
    children: React.ReactNode;
  }) {
  const value = useMemo(
    () => ({ client, supabaseUrl, catalogue, track, session, language, now, welcomesGuests }),
    [client, supabaseUrl, catalogue, track, session, language, now, welcomesGuests],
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

/** The Catalogue the app reads from. */
export function useCatalogue(): MediaProvider {
  return useClientValue().catalogue;
}

/** Records an analytics event through the function the app provided. */
export function useAnalytics(): Track {
  return useClientValue().track;
}

/** The signed-in user, or null when signed out. */
export function useSession(): SignedInUser | null {
  return useClientValue().session;
}

/** The Language the User reads the Catalogue copy in. */
export function useLanguage(): Enums<'app_language'> {
  return useClientValue().language;
}

/** Whether someone with no session becomes a Guest on their first Track. */
export function useWelcomesGuests(): boolean {
  return useClientValue().welcomesGuests;
}

/**
 * The current moment, read from the clock the app provided. A new Date each render: derive
 * from it during render, and keep it out of effect and memo deps and query keys.
 */
export function useNow(): Date {
  return useClientValue().now();
}
