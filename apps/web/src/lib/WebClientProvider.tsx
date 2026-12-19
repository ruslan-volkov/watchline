import {
  ClientProvider,
  type Track,
  useAuth,
  useResetCatalogueTextOnLanguageChange,
} from '@watchline/client';
import { usePreferences } from '../account/usePreferences';
import { webCatalogues } from './catalogue';
import { client, supabase } from './supabase';
import { analytics, useAnalyticsIdentity } from './webAnalytics';

const catalogueIn = webCatalogues({
  supabaseUrl: supabase.url,
  anonKey: supabase.anonKey,
  analyticsConsent: analytics.enabled,
});

export function WebClientProvider({
  track,
  children,
}: {
  track: Track;
  children: React.ReactNode;
}) {
  const { user } = useAuth();
  useAnalyticsIdentity();
  const { language } = usePreferences();
  useResetCatalogueTextOnLanguageChange(language);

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
