import {
  ClientProvider,
  type Track,
  useAuth,
  useResetCatalogueTextOnLanguageChange,
} from '@watchline/client';
import { appLanguage } from '@watchline/i18n';
import { webCatalogues } from './catalogue';
import { client, supabase } from './supabase';
import { useAnalyticsIdentity } from './webAnalytics';

const catalogueIn = webCatalogues({ supabaseUrl: supabase.url, anonKey: supabase.anonKey });

export function WebClientProvider({
  track,
  children,
}: {
  track: Track;
  children: React.ReactNode;
}) {
  const { profile, user } = useAuth();
  useAnalyticsIdentity();
  const language = appLanguage(profile, navigator.language);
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
