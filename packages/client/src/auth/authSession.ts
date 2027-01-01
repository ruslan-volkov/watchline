import type { Session } from '@supabase/supabase-js';
import type { QueryClient } from '@tanstack/react-query';

import { isGuest, type Tables, type TablesUpdate } from '@watchline/domain';
import type { Track } from '../analytics/events';
import type { SignedInUser } from '../clientContext';
import type { Client } from '../createClient';
import { deleteAccount } from './api';

export type Profile = Tables<'profiles'>;

export interface AuthState {
  session: Session | null;
  profile: Profile | null;
  profileError: Error | null;
  initializing: boolean;
  user: SignedInUser | null;
}

export interface AuthOptions {
  client: Client;
  queryClient: QueryClient;
  dropPersistedCache?: () => unknown;
  timeZone: () => string | undefined;
  track: Track;
  profileRetryDelayMs?: number;
  pushToken?: () => string | null;
  dropQueuedUsage?: () => void;
}

export interface AuthSession {
  start(): () => void;
  getState(): AuthState;
  subscribe(listener: () => void): () => void;
  updateProfile(patch: TablesUpdate<'profiles'>): Promise<void>;
  retryProfile(): Promise<void>;
  signOut(): Promise<void>;
  deleteAccount(): Promise<void>;
}

const PROFILE_READ_RETRIES = 2;

class ProfileNotSavedError extends Error {
  constructor() {
    super('The profile change reached no row');
    this.name = 'ProfileNotSavedError';
  }
}

class ProfileMissingError extends Error {
  constructor() {
    super('The User has no profile row');
    this.name = 'ProfileMissingError';
  }
}

const UNKNOWN = Symbol('unknown user');

function userOf(session: Session | null, profile: Profile | null): SignedInUser | null {
  return session ? { userId: session.user.id, timeZone: profile?.timezone ?? null } : null;
}

export function createAuthSession({
  client,
  queryClient,
  dropPersistedCache,
  timeZone,
  track,
  profileRetryDelayMs = 1000,
  pushToken = () => null,
  dropQueuedUsage = () => {},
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

  function follow(session: Session | null) {
    const userId = session?.user.id ?? null;
    const becameGuest = currentUserId === null && isGuest(session);
    if (currentUserId !== UNKNOWN && userId !== currentUserId && !becameGuest) {
      queryClient.clear();
      void dropPersistedCache?.();
    }
    currentUserId = userId;
  }

  async function readProfile(userId: string): Promise<Profile> {
    for (let attempt = 0; ; attempt++) {
      const { data, error } = await client
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();
      if (data) return data;
      if (attempt === PROFILE_READ_RETRIES) throw error ?? new ProfileMissingError();
      await new Promise((resolve) => setTimeout(resolve, profileRetryDelayMs));
    }
  }

  function fetchProfile(userId: string): Promise<void> {
    if (reading?.userId === userId) return reading.done;
    const done = loadProfile(userId).finally(() => {
      if (reading?.done === done) reading = null;
    });
    reading = { userId, done };
    return done;
  }

  async function loadProfile(userId: string) {
    let data: Profile;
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
    if (zone && data.timezone !== zone) {
      // A query builder sends nothing until it is awaited or `then`'d.
      void client
        .from('profiles')
        .update({ timezone: zone })
        .eq('id', userId)
        .then(() => undefined);
    }
  }

  async function writeProfile(userId: string, patch: TablesUpdate<'profiles'>) {
    const { data, error } = await client
      .from('profiles')
      .update(patch)
      .eq('id', userId)
      .select('id');
    if (error) throw error;
    return data.length > 0;
  }

  async function saveProfile(userId: string, patch: TablesUpdate<'profiles'>) {
    if (await writeProfile(userId, patch)) return;
    if (!isGuest(state.session)) {
      const { error } = await client.auth.refreshSession();
      if (error) throw error;
      if (await writeProfile(userId, patch)) return;
    }
    throw new ProfileNotSavedError();
  }

  return {
    start() {
      let active = true;

      // biome-ignore lint/plugin/no-ignored-supabase-error: a session that cannot be refreshed opens signed out, and onAuthStateChange brings it back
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
      const { username: _shownOnceSaved, ...shownAtOnce } = patch;
      if (saved) set({ profile: { ...saved, ...shownAtOnce } });
      try {
        await saveProfile(userId, patch);
      } catch (error) {
        if (state.session?.user.id === userId) set({ profile: saved });
        await fetchProfile(userId);
        throw error;
      }
      if (reading?.userId === userId) await reading.done;
      if (state.session?.user.id === userId && state.profile) {
        set({ profile: { ...state.profile, ...patch } });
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
      const token = pushToken();
      if (token) {
        // biome-ignore lint/plugin/no-ignored-supabase-error: best effort, sign-out goes on without it (ADR 0031)
        await client.from('push_tokens').delete().eq('token', token);
      }
      const { error } = await client.auth.signOut();
      if (error && state.session) throw error;
    },

    async deleteAccount() {
      await deleteAccount(client);
      dropQueuedUsage();
      // biome-ignore lint/plugin/no-ignored-supabase-error: the account is already deleted, so this must not read as a failed deletion
      await client.auth.signOut();
    },
  };
}
