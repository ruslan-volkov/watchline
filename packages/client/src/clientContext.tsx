import { createContext, useContext, useMemo } from 'react';

import type { Enums } from '@watchline/domain';

import type { Track } from './analytics/events';
import type { MediaProvider } from './catalogue/mediaProvider';
import type { Client } from './createClient';

export interface SignedInUser {
  userId: string;
  timeZone: string | null;
}

interface ClientValue {
  client: Client;
  supabaseUrl: string;
  catalogue: MediaProvider;
  track: Track;
  session: SignedInUser | null;
  language: Enums<'app_language'>;
  now: () => Date;
  welcomesGuests: boolean;
}

const systemClock = () => new Date();

const ClientContext = createContext<ClientValue | undefined>(undefined);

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

export function useClient(): Client {
  return useClientValue().client;
}

export function useSupabaseUrl(): string {
  return useClientValue().supabaseUrl;
}

export function useCatalogue(): MediaProvider {
  return useClientValue().catalogue;
}

export function useAnalytics(): Track {
  return useClientValue().track;
}

export function useSession(): SignedInUser | null {
  return useClientValue().session;
}

export function useLanguage(): Enums<'app_language'> {
  return useClientValue().language;
}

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
