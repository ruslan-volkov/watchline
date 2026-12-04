import type { Session } from '@supabase/supabase-js';
import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { track } from '@/lib/analytics';
import type { Client } from '@/lib/createClient';
import { queryPersister } from '@/lib/queryPersist';
import type { Tables, TablesUpdate } from '@watchline/domain';

type Profile = Tables<'profiles'>;

interface AuthContextValue {
  session: Session | null;
  profile: Profile | null;
  /** True until the initial session + profile fetch settles. */
  initializing: boolean;
  refreshProfile: () => Promise<void>;
  updateProfile: (patch: TablesUpdate<'profiles'>) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

/** Tracks the session and profile of `client`, the app's one Supabase client. */
export function AuthProvider({ client, children }: { client: Client; children: React.ReactNode }) {
  const qc = useQueryClient();
  const currentUserId = useRef<string | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [initializing, setInitializing] = useState(true);

  const fetchProfile = useCallback(
    async (userId: string) => {
      const { data } = await client.from('profiles').select('*').eq('id', userId).maybeSingle();
      setProfile(data ?? null);
      // Keep the stored timezone aligned with the device, so the daily digest can
      // fire at the user's local digest_time. Silent — never blocks the UI.
      if (data) {
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
        if (tz && data.timezone !== tz) {
          void client.from('profiles').update({ timezone: tz }).eq('id', userId);
        }
      }
    },
    [client],
  );

  useEffect(() => {
    let active = true;

    client.auth.getSession().then(async ({ data }) => {
      if (!active) return;
      currentUserId.current = data.session?.user.id ?? null;
      setSession(data.session);
      if (data.session) await fetchProfile(data.session.user.id);
      if (active) setInitializing(false);
    });

    const { data: sub } = client.auth.onAuthStateChange((_event, next) => {
      const nextId = next?.user.id ?? null;
      // Different user (login / logout / account switch) → drop all cached data
      // so the previous account's entries/friends don't leak into the new one.
      if (nextId !== currentUserId.current) {
        qc.clear();
        // Drop the disk copy too, or the previous account's lists would be
        // restored on the next launch.
        void queryPersister.removeClient();
        currentUserId.current = nextId;
      }
      setSession(next);
      if (next) {
        fetchProfile(next.user.id);
      } else {
        setProfile(null);
      }
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [client, fetchProfile, qc]);

  const refreshProfile = useCallback(async () => {
    if (session) await fetchProfile(session.user.id);
  }, [session, fetchProfile]);

  const updateProfile = useCallback(
    async (patch: TablesUpdate<'profiles'>) => {
      if (!session) return;
      // Optimistic: reflect immediately (theme / density toggles feel instant).
      setProfile((prev) => (prev ? { ...prev, ...patch } : prev));
      const { error } = await client.from('profiles').update(patch).eq('id', session.user.id);
      if (error) {
        // Roll back to source of truth on failure.
        await fetchProfile(session.user.id);
        throw error;
      }
    },
    [client, session, fetchProfile],
  );

  const signOut = useCallback(async () => {
    // Before the call: AnalyticsProvider forgets the person as soon as the
    // session clears, and this event belongs to the account that left.
    track('signed_out');
    await client.auth.signOut();
  }, [client]);

  const value = useMemo(
    () => ({ session, profile, initializing, refreshProfile, updateProfile, signOut }),
    [session, profile, initializing, refreshProfile, updateProfile, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
