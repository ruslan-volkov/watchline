import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { MutationCache, QueryClient } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Alert, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ConfettiProvider } from '@/components/Confetti';
import { SprayProvider } from '@/components/Spray';
import { AnalyticsProvider } from '@/contexts/AnalyticsContext';
import { DensityProvider } from '@/contexts/DensityContext';
import { ThemeProvider, useTheme } from '@/contexts/ThemeContext';
import { NasConfigProvider } from '@/features/nas/NasConfigContext';
import { type Destination, whereTo } from '@watchline/domain';
import { ProfileUnavailable } from '@/features/auth/ProfileUnavailable';
import { PushRegistrationProvider } from '@/features/notifications/PushRegistrationContext';
import { useNotificationRouting } from '@/features/notifications/useNotificationRouting';
import { track } from '@/lib/analytics';
import {
  AuthProvider,
  createClient,
  ClientProvider,
  raisesGlobalAlert,
  useAuth,
} from '@watchline/client';
import { areaOf, redirectFor } from '@/lib/guard';
import { queryPersister, queryPersistOptions } from '@/lib/queryPersist';
import { mediaProvider } from '@/media/provider';
import { supabaseConfig } from '@/lib/supabaseConfig';

// Splash grounds, kept in sync with the expo-splash-screen plugin in app.json.
const SPLASH_LIGHT = '#F5C518';
const SPLASH_DARK = '#17140C';

// Hold the native splash (brand ground + timeline mark) until auth has settled.
// Otherwise it hides as soon as JS mounts and the app shows a bare white screen
// with a spinner while the session loads. Called at module scope, not in a hook:
// by the time a component runs, the splash may already be gone.
SplashScreen.preventAutoHideAsync().catch(() => {
  // Already hidden — nothing left to hold.
});
SplashScreen.setOptions({ fade: true, duration: 250 });

/** The app's one Supabase client (ADR 0006). */
const client = createClient({ storage: AsyncStorage, ...supabaseConfig });

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 1 } },
  // Screens fire mutations without their own error handling, so a failed write
  // (rejected insert, network drop) would otherwise vanish silently. A refusal by the
  // database's rules (EntryError), and any failure of a mutation whose caller reports it
  // (a Track, a Status change), is explained by the screen that asked: one alert, not two.
  mutationCache: new MutationCache({
    onError: (error, _variables, _context, mutation) => {
      if (!raisesGlobalAlert(error, mutation.meta)) return;
      console.warn('[mutation]', error);
      Alert.alert('Action impossible', 'La modification n’a pas pu être enregistrée. Réessaie.');
    },
  }),
});

/** The device's time zone, which the profile keeps in step for the Daily Digest. */
const deviceTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/** Drops the disk copy of the query cache, or the previous account's lists would be restored
 *  on the next launch. */
const dropPersistedCache = () => queryPersister.removeClient();

/** Hands the data hooks this app's Supabase client, its Catalogue, its analytics and the
 *  signed-in user, from the auth context. */
function AppClientProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  return (
    <ClientProvider
      client={client}
      supabaseUrl={supabaseConfig.url}
      catalogue={mediaProvider}
      track={track}
      session={user}
    >
      {children}
    </ClientProvider>
  );
}

/** Sends people where the navigation guard says, and returns its answer. */
function useProtectedRoute(): Destination {
  const { session, profile, profileError, initializing } = useAuth();
  const segments = useSegments() as string[];
  const router = useRouter();
  const destination = whereTo({
    session,
    profile,
    profileError,
    initializing,
    area: areaOf(segments),
  });

  useEffect(() => {
    const href = redirectFor(destination);
    if (href) router.replace(href);
  }, [destination, router]);

  return destination;
}

function RootNavigator() {
  const { profile } = useAuth();
  const { colors, scheme } = useTheme();
  const destination = useProtectedRoute();
  const gating = destination === 'wait';

  useNotificationRouting(!gating && !!profile?.username);

  // Reveal the app only once there's something real to show.
  useEffect(() => {
    if (!gating) SplashScreen.hide();
  }, [gating]);

  if (gating) {
    // The native splash still covers this view; paint it the same ground so an
    // early hide lands on the brand colour instead of a white flash.
    return (
      <View style={{ flex: 1, backgroundColor: scheme === 'dark' ? SPLASH_DARK : SPLASH_LIGHT }} />
    );
  }

  if (destination === 'error') return <ProfileUnavailable />;

  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="media/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="search" options={{ presentation: 'modal' }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <PersistQueryClientProvider client={queryClient} persistOptions={queryPersistOptions}>
          <AuthProvider
            client={client}
            timeZone={deviceTimeZone}
            dropPersistedCache={dropPersistedCache}
            track={track}
          >
            <AppClientProvider>
              <ThemeProvider>
                <DensityProvider>
                  <AnalyticsProvider>
                    <PushRegistrationProvider>
                      <NasConfigProvider>
                        <ConfettiProvider>
                          <SprayProvider>
                            <RootNavigator />
                          </SprayProvider>
                        </ConfettiProvider>
                      </NasConfigProvider>
                    </PushRegistrationProvider>
                  </AnalyticsProvider>
                </DensityProvider>
              </ThemeProvider>
            </AppClientProvider>
          </AuthProvider>
        </PersistQueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
