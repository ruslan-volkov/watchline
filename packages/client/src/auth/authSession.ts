import type { Session } from '@supabase/supabase-js';
import type { QueryClient } from '@tanstack/react-query';

import { isGuest, type Tables, type TablesUpdate } from '@watchline/domain';
import type { Track } from '../analytics/events';
import type { SignedInUser } from '../clientContext';
import type { Client } from '../createClient';
import { deleteAccount } from './api';

export type Profile = Tables<'profiles'>;

/** Who is signed in, as the app knows it. */
export interface AuthState {
  session: Session | null;
  profile: Profile | null;
  /** Why the profile could not be read, after its retries; null when nothing failed. */
  profileError: Error | null;
  /** True until the first session and profile read settles. */
  initializing: boolean;
  /** The signed-in User as the data hooks need it, or null when signed out. */
  user: SignedInUser | null;
}

/** What the app hands the auth session: its client and query cache, and its platform pieces. */
export interface AuthOptions {
  client: Client;
  queryClient: QueryClient;
  /** Drops the copy of the query cache the app keeps on disk, if it keeps one. */
  dropPersistedCache?: () => unknown;
  /** The device's or browser's IANA time zone. */
  timeZone: () => string | undefined;
  track: Track;
  /** How long to wait before reading a failed profile again. */
  profileRetryDelayMs?: number;
}

export interface AuthSession {
  /** Starts following the client's auth changes; returns the function that stops it. */
  start(): () => void;
  getState(): AuthState;
  subscribe(listener: () => void): () => void;
  /** Writes `patch` to the profile, showing it at once and re-reading the profile if it fails.
   *  A Username shows only once the database holds it: another User may hold it already, and
   *  the navigation guard leaves onboarding as soon as the profile has one. */
  updateProfile(patch: TablesUpdate<'profiles'>): Promise<void>;
  /** Reads the profile again after its read failed; the failure stands until the read settles. */
  retryProfile(): Promise<void>;
  signOut(): Promise<void>;
  /** Erases the account for good, then signs out, which empties the query cache. */
  deleteAccount(): Promise<void>;
}

/** How many times a failed profile read is tried again before the failure shows. */
const PROFILE_READ_RETRIES = 2;

/** Not yet known: the first session read decides it without counting as a change of user. */
const UNKNOWN = Symbol('unknown user');

function userOf(session: Session | null, profile: Profile | null): SignedInUser | null {
  return session ? { userId: session.user.id, timeZone: profile?.timezone ?? null } : null;
}

/**
 * The signed-in session and profile of `client`, kept outside React so both apps' providers
 * share it. A change of user empties the query cache, so one account's lists never show in
 * another's.
 */
export function createAuthSession({
  client,
  queryClient,
  dropPersistedCache,
  timeZone,
  track,
  profileRetryDelayMs = 1000,
}: AuthOptions): AuthSession {
  let state: AuthState = {
    session: null,
    profile: null,
    profileError: null,
    initializing: true,
    user: null,
  };
  let reading: { userId: string; done: Promise<void> } | null = null;
  let currentUserId: string | null | typeof UNKNOWN = UNKNOWN;
  const listeners = new Set<() => void>();

  function set(patch: Partial<Omit<AuthState, 'user'>>) {
    const next = { ...state, ...patch };
    const user = userOf(next.session, next.profile);
    const sameUser = user?.userId === state.user?.userId && user?.timeZone === state.user?.timeZone;
    state = { ...next, user: sameUser ? state.user : user };
    for (const listener of listeners) listener();
  }

  /**
   * Empties the query cache when the session belongs to someone other than before. Not when
   * someone with no session becomes a Guest (ADR 0007): the cache holds only what anyone may
   * read, and the Track that created the Guest is still settling in it.
   */
  function follow(session: Session | null) {
    const userId = session?.user.id ?? null;
    const becameGuest = currentUserId === null && isGuest(session);
    if (currentUserId !== UNKNOWN && userId !== currentUserId && !becameGuest) {
      queryClient.clear();
      void dropPersistedCache?.();
    }
    currentUserId = userId;
  }

  async function readProfile(userId: string): Promise<Profile | null> {
    for (let attempt = 0; ; attempt++) {
      const { data, error } = await client
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();
      if (!error) return data;
      if (attempt === PROFILE_READ_RETRIES) throw error;
      await new Promise((resolve) => setTimeout(resolve, profileRetryDelayMs));
    }
  }

  /** Reads `userId`'s profile into the state, joining a read of it already under way. */
  function fetchProfile(userId: string): Promise<void> {
    if (reading?.userId === userId) return reading.done;
    const done = loadProfile(userId).finally(() => {
      if (reading?.done === done) reading = null;
    });
    reading = { userId, done };
    return done;
  }

  async function loadProfile(userId: string) {
    let data: Profile | null;
    try {
      data = await readProfile(userId);
    } catch (error) {
      if (state.session?.user.id !== userId) return;
      const profileShown = state.profile !== null;
      if (!profileShown) set({ profileError: error as Error });
      return;
    }
    if (state.session?.user.id !== userId) return;
    set({ profile: data, profileError: null });
    const zone = timeZone();
    if (data && zone && data.timezone !== zone) {
      // A query builder sends nothing until it is awaited or `then`'d.
      void client
        .from('profiles')
        .update({ timezone: zone })
        .eq('id', userId)
        .then(() => undefined);
    }
  }

  return {
    start() {
      let active = true;

      client.auth.getSession().then(async ({ data }) => {
        if (!active) return;
        if (currentUserId === UNKNOWN) follow(data.session);
        set({ session: data.session });
        if (data.session) await fetchProfile(data.session.user.id);
        if (active) set({ initializing: false });
      });

      const { data: subscription } = client.auth.onAuthStateChange((_event, next) => {
        if (!active) return;
        follow(next);
        const switched = next?.user.id !== state.session?.user.id;
        set(switched ? { session: next, profile: null, profileError: null } : { session: next });
        if (next) void fetchProfile(next.user.id);
      });

      return () => {
        active = false;
        subscription.subscription.unsubscribe();
      };
    },

    getState: () => state,

    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    async updateProfile(patch) {
      const userId = state.session?.user.id;
      if (!userId) return;
      const saved = state.profile;
      const { username, ...shownAtOnce } = patch;
      if (saved) set({ profile: { ...saved, ...shownAtOnce } });
      const { error } = await client.from('profiles').update(patch).eq('id', userId);
      if (error) {
        if (state.session?.user.id === userId) set({ profile: saved });
        await fetchProfile(userId);
        throw error;
      }
      if (username !== undefined && state.session?.user.id === userId && state.profile) {
        set({ profile: { ...state.profile, username } });
      }
    },

    async retryProfile() {
      const userId = state.session?.user.id;
      if (!userId) return;
      await fetchProfile(userId);
    },

    async signOut() {
      // Before the call: the app forgets the person for analytics as soon as the session
      // clears, and this event belongs to the account that left.
      track('signed_out');
      await client.auth.signOut();
    },

    async deleteAccount() {
      await deleteAccount(client);
      await client.auth.signOut();
    },
  };
}
