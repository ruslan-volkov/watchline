import { useGlobalSearchParams, usePathname } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { useAuth } from '@watchline/client';
import {
  type AnalyticsProperties,
  identify,
  initAnalytics,
  isAnalyticsAnswered,
  isAnalyticsEnabled,
  resetIdentity,
  screenNameFromPath,
  setAnalyticsEnabled,
  trackScreen,
} from '@/lib/analytics';

interface AnalyticsContextValue {
  ready: boolean;
  enabled: boolean;
  answered: boolean;
  setEnabled: (next: boolean) => void;
}

const AnalyticsContext = createContext<AnalyticsContextValue | undefined>(undefined);

export function AnalyticsProvider({ children }: { children: React.ReactNode }) {
  const { session, profile } = useAuth();
  const pathname = usePathname();
  const params = useGlobalSearchParams();
  // Nothing is sent before stored consent has been read, so an opted-out user
  // can't leak a launch or a first screen view through a race.
  const [ready, setReady] = useState(false);
  const [enabled, setEnabledState] = useState(isAnalyticsEnabled());
  const [answered, setAnswered] = useState(isAnalyticsAnswered());

  useEffect(() => {
    let active = true;
    void initAnalytics().then(() => {
      if (!active) return;
      setEnabledState(isAnalyticsEnabled());
      setAnswered(isAnalyticsAnswered());
      setReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const userId = session?.user.id ?? null;
  const username = profile?.username ?? null;

  useEffect(() => {
    if (!ready) return;
    if (userId) identify(userId, { username });
    else resetIdentity();
  }, [ready, userId, username]);

  // `useGlobalSearchParams` hands back a fresh object on every render, so the
  // effect keys off a serialised copy — otherwise one navigation would report
  // several screen views.
  const paramsKey = JSON.stringify(params ?? {});
  useEffect(() => {
    if (!ready) return;
    const parsed = JSON.parse(paramsKey) as AnalyticsProperties;
    trackScreen(screenNameFromPath(pathname), { path: pathname, ...parsed });
  }, [ready, pathname, paramsKey]);

  const setEnabled = useCallback((next: boolean) => {
    setEnabledState(next);
    setAnswered(true);
    void setAnalyticsEnabled(next);
  }, []);

  const value = useMemo<AnalyticsContextValue>(
    () => ({ ready, enabled, answered, setEnabled }),
    [ready, enabled, answered, setEnabled],
  );

  return <AnalyticsContext.Provider value={value}>{children}</AnalyticsContext.Provider>;
}

export function useAnalyticsConsent(): AnalyticsContextValue {
  const ctx = useContext(AnalyticsContext);
  if (!ctx) throw new Error('useAnalyticsConsent must be used within AnalyticsProvider');
  return ctx;
}
