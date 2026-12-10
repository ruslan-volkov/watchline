import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';

import {
  ClientProvider,
  mediaKeys,
  searchKeys,
  type Track,
  useAuth,
  watchKeys,
} from '@watchline/client';
import { pageLanguage } from '../account/preferences';
import { webCatalogues } from './catalogue';
import { client, supabase } from './supabase';

const catalogueIn = webCatalogues({ supabaseUrl: supabase.url, anonKey: supabase.anonKey });

/**
 * What the data hooks need from the web: its Supabase client, the Catalogue through the
 * catalogue Edge Function in the User's Language, its analytics, who is signed in, and the
 * Language the Catalogue copy is read in. Someone with no session becomes a Guest on their
 * first Track (ADR 0007). When the Language changes, what the Catalogue and
 * the copy said in the other one is read again.
 */
export function WebClientProvider({
  track,
  children,
}: {
  track: Track;
  children: React.ReactNode;
}) {
  const { profile, user } = useAuth();
  const language = pageLanguage(profile, navigator.language);
  const queryClient = useQueryClient();
  const shownIn = useRef(language);

  useEffect(() => {
    if (shownIn.current === language) return;
    shownIn.current = language;
    void queryClient.resetQueries({ queryKey: searchKeys.all });
    void queryClient.resetQueries({ queryKey: mediaKeys.all });
    void queryClient.resetQueries({ queryKey: watchKeys.copies() });
  }, [language, queryClient]);

  return (
    <ClientProvider
      client={client}
      supabaseUrl={supabase.url}
      catalogue={catalogueIn(language)}
      track={track}
      session={user}
      language={language}
      welcomesGuests
    >
      {children}
    </ClientProvider>
  );
}
