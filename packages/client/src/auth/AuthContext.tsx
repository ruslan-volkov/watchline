import { useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, useEffect, useMemo, useSyncExternalStore } from 'react';

import type { TablesUpdate } from '@watchline/domain';
import { type AuthOptions, type AuthState, createAuthSession } from './authSession';

interface AuthContextValue extends AuthState {
  updateProfile: (patch: TablesUpdate<'profiles'>) => Promise<void>;
  /** Reads the profile again after its read failed; the failure stands until the read settles. */
  retryProfile: () => Promise<void>;
  signOut: () => Promise<void>;
  /** Delete Account: erases the account for good, then signs out. */
  deleteAccount: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

type AuthProviderProps = Omit<AuthOptions, 'queryClient'> & { children: React.ReactNode };

/**
 * Follows the session and profile of `client`, the app's one Supabase client, inside the
 * app's QueryClient. The platform pieces (`timeZone`, `dropPersistedCache`, `track`) must keep
 * their identity between renders: a new one starts the session over.
 */
export function AuthProvider({
  client,
  timeZone,
  dropPersistedCache,
  track,
  children,
}: AuthProviderProps) {
  const queryClient = useQueryClient();
  const auth = useMemo(
    () => createAuthSession({ client, queryClient, timeZone, dropPersistedCache, track }),
    [client, queryClient, timeZone, dropPersistedCache, track],
  );
  useEffect(() => auth.start(), [auth]);
  const state = useSyncExternalStore(auth.subscribe, auth.getState);

  const value = useMemo(
    () => ({
      ...state,
      updateProfile: auth.updateProfile,
      retryProfile: auth.retryProfile,
      signOut: auth.signOut,
      deleteAccount: auth.deleteAccount,
    }),
    [state, auth],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/** The signed-in session and profile, and what can be done with them. */
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
