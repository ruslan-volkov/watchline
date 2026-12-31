import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { MutationCache, QueryClient } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { I18nextProvider } from 'react-i18next';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ConfettiProvider } from '@/components/Confetti';
import { ErrorReportBoundary } from '@/components/ErrorReportBoundary';
import { SplashGround } from '@/components/SplashGround';
import { SprayProvider } from '@/components/Spray';
import { AnalyticsProvider, useAnalyticsConsent } from '@/contexts/AnalyticsContext';
import { DensityProvider } from '@/contexts/DensityContext';
import { ThemeProvider, useTheme } from '@/contexts/ThemeContext';
import { AgeGate } from '@/features/age/AgeGate';
import { appAgeCheck, openPlayStore } from '@/features/age/appAgeCheck';
import { useAgeCheck } from '@/features/age/useAgeCheck';
import { AnalyticsQuestion } from '@/features/analytics/AnalyticsQuestion';
import { NasConfigProvider } from '@/features/nas/NasConfigContext';
import { type Destination, whereTo } from '@watchline/domain';
import { ProfileUnavailable } from '@/features/auth/ProfileUnavailable';
import { useNotificationChannelFollowsLanguage } from '@/features/notifications/notificationChannel';
import { PushRegistrationProvider } from '@/features/notifications/PushRegistrationContext';
import { registeredPushToken } from '@/features/notifications/registerPush';
import { useNotificationRouting } from '@/features/notifications/useNotificationRouting';
import { alertChangeFailed } from '@/lib/alerts';
import { dropQueuedUsage, isAnalyticsEnabled, track } from '@/lib/analytics';
import { errorReportClient } from '@/lib/errorReports';
import { i18n } from '@/lib/i18n';
import { usePhoneLanguage } from '@/lib/phoneLanguage';
import {
  AuthProvider,
  createClient,
  ClientProvider,
  raisesGlobalAlert,
  useAuth,
} from '@watchline/client';
import { areaOf, redirectFor } from '@/lib/guard';
import { keptQueryCache, useKeptQueryCacheFollowsLanguage } from '@/lib/queryPersist';
import { catalogueIn } from '@/media/provider';
import { supabaseConfig } from '@/lib/supabaseConfig';

// Hold the native splash (the logo on its ground) until auth has settled.
// Otherwise it hides as soon as JS mounts and the app shows a bare white screen
// with a spinner while the session loads. Called at module scope, not in a hook:
// by the time a component runs, the splash may already be gone.
SplashScreen.preventAutoHideAsync().catch(() => {});
SplashScreen.setOptions({ fade: true, duration: 250 });

const client = createClient({
  storage: AsyncStorage,
  analyticsConsent: isAnalyticsEnabled,
  ...supabaseConfig,
});

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 1 } },
  mutationCache: new MutationCache({
    onError: (error, _variables, _context, mutation) => {
      if (!raisesGlobalAlert(error, mutation.meta)) return;
      console.warn('[mutation]', error);
      alertChangeFailed();
    },
  }),
});

const deviceTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

const dropPersistedCache = () => keptQueryCache.drop();

function AppClientProvider({ children }: { children: React.ReactNode }) {
  const { user, profile } = useAuth();
  const language = usePhoneLanguage();
  useKeptQueryCacheFollowsLanguage(profile ? language : null);
  useNotificationChannelFollowsLanguage(language);
  return (
    <ClientProvider
      client={client}
      supabaseUrl={supabaseConfig.url}
      catalogue={catalogueIn(language)}
      track={track}
      session={user}
      language={language}
    >
      {children}
    </ClientProvider>
  );
}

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
  const { profile, session } = useAuth();
  const { colors, scheme } = useTheme();
  const destination = useProtectedRoute();
  const consent = useAnalyticsConsent();
  const age = useAgeCheck(appAgeCheck);
  const gating = destination === 'wait' || !consent.ready || age.verdict === null;
  const refused = age.verdict !== null && age.verdict !== 'allowed' ? age.verdict : null;

  useNotificationRouting(!gating && !refused && consent.answered && !!profile?.username);

  useEffect(() => {
    if (!gating) SplashScreen.hide();
  }, [gating]);

  if (gating) return <SplashGround />;

  const asking = !consent.answered || refused !== null;
  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <View
        style={{ flex: 1 }}
        accessibilityElementsHidden={asking}
        importantForAccessibility={asking ? 'no-hide-descendants' : 'auto'}
      >
        {destination === 'error' ? (
          <ProfileUnavailable />
        ) : (
          <Stack
            screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}
          >
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="(auth)" />
            <Stack.Screen name="media/[id]" options={{ headerShown: false }} />
            <Stack.Screen name="search" options={{ presentation: 'modal' }} />
          </Stack>
        )}
      </View>
      {refused ? (
        <View style={StyleSheet.absoluteFill}>
          <AgeGate
            verdict={refused}
            signedIn={!!session}
            retrying={age.retrying}
            onRetry={age.retry}
            onOpenPlayStore={openPlayStore}
          />
        </View>
      ) : asking ? (
        <View style={StyleSheet.absoluteFill}>
          <AnalyticsQuestion onAnswer={consent.setEnabled} />
        </View>
      ) : null}
    </>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <I18nextProvider i18n={i18n}>
        <SafeAreaProvider>
          <ErrorReportBoundary client={errorReportClient}>
            <PersistQueryClientProvider
              client={queryClient}
              persistOptions={keptQueryCache.persistOptions}
            >
              <AuthProvider
                client={client}
                timeZone={deviceTimeZone}
                dropPersistedCache={dropPersistedCache}
                track={track}
                pushToken={registeredPushToken}
                dropQueuedUsage={dropQueuedUsage}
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
          </ErrorReportBoundary>
        </SafeAreaProvider>
      </I18nextProvider>
    </GestureHandlerRootView>
  );
}
