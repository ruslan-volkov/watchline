import { QueryClient } from '@tanstack/react-query';

import { isUsernameTaken, type Tables } from '@watchline/domain';
import { type AuthSession, type AuthState, createAuthSession } from './authSession';
import { type Client, createClient } from '@watchline/client';
import { answerWith, memoryStorage, type SupabaseRequest } from '../fakeSupabase';

const url = 'http://127.0.0.1:54321';
const sessionKey = 'sb-127-auth-token';
const zone = 'Europe/Paris';

function user(id: string) {
  return { id, aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '' };
}

function sessionOf(userId: string) {
  return {
    access_token: `token-${userId}`,
    refresh_token: 'refresh',
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    user: user(userId),
  };
}

function profileOf(id: string, patch: Partial<Tables<'profiles'>> = {}): Tables<'profiles'> {
  return {
    id,
    username: `user-${id}`,
    timezone: zone,
    theme_preference: 'system',
    ...patch,
  } as Tables<'profiles'>;
}

interface Backend {
  profiles: Map<string, Tables<'profiles'>>;
  refuseUpdates?: number;
  refusal?: { code: string; message: string };
  refuseDeletion?: number;
  failReads?: number;
  failPushTokenDeletes?: boolean;
}

function serve(backend: Backend): SupabaseRequest[] {
  return answerWith((request) => {
    if (request.path.startsWith('/auth/v1/token?grant_type=refresh_token')) {
      const guestWhoConfirmedTheirEmail = sessionOf('guest');
      return { body: guestWhoConfirmedTheirEmail };
    }
    if (request.path.startsWith('/auth/v1/token')) {
      const { email } = request.body as { email: string };
      return { body: sessionOf(email.split('@')[0]) };
    }
    if (request.path.startsWith('/auth/v1/signup')) {
      const guest = sessionOf('guest');
      return { body: { ...guest, user: { ...guest.user, is_anonymous: true } } };
    }
    if (request.path.startsWith('/auth/v1/logout')) return { status: 204 };
    if (request.path === '/functions/v1/delete-account') {
      if (backend.refuseDeletion) {
        return { status: backend.refuseDeletion, body: { error: 'internal error' } };
      }
      return { body: { deleted: true } };
    }
    if (request.path.startsWith('/rest/v1/push_tokens') && request.method === 'DELETE') {
      if (backend.failPushTokenDeletes) {
        return { status: 500, body: { message: 'server down', code: 'XX000' } };
      }
      return { status: 204 };
    }
    if (request.path.startsWith('/rest/v1/profiles')) {
      const id = new URLSearchParams(request.path.split('?')[1]).get('id')?.replace('eq.', '');
      const row = id ? backend.profiles.get(id) : undefined;
      if (request.method === 'PATCH') {
        if (backend.refuseUpdates) {
          return {
            status: backend.refuseUpdates,
            body: backend.refusal ?? { message: 'refused', code: '42501' },
          };
        }
        if (row && id) backend.profiles.set(id, { ...row, ...(request.body as object) });
        return { status: 204 };
      }
      if (backend.failReads) {
        backend.failReads--;
        return { status: 500, body: { message: 'server down', code: 'XX000' } };
      }
      return { body: row ?? null };
    }
    throw new Error(`Unexpected request ${request.method} ${request.path}`);
  });
}

let client: Client | undefined;
let stop: (() => void) | undefined;
const queryClients: QueryClient[] = [];
const realFetch = global.fetch;

afterEach(() => {
  stop?.();
  client?.auth.stopAutoRefresh();
  for (const qc of queryClients.splice(0)) qc.clear();
  global.fetch = realFetch;
});

function start(storedUserId?: string, pushToken: string | null = null) {
  client = createClient({
    storage: memoryStorage(
      storedUserId ? { [sessionKey]: JSON.stringify(sessionOf(storedUserId)) } : {},
    ),
    url,
    anonKey: 'anon-key',
  });
  const queryClient = new QueryClient();
  queryClients.push(queryClient);
  queryClient.setQueryData(['entries'], ['cached']);
  const dropPersistedCache = jest.fn();
  const track = jest.fn();
  const auth = createAuthSession({
    client,
    queryClient,
    dropPersistedCache,
    timeZone: () => zone,
    track,
    profileRetryDelayMs: 0,
    pushToken: () => pushToken,
  });
  stop = auth.start();
  return { auth, client, queryClient, dropPersistedCache, track };
}

function until(auth: AuthSession, ready: (state: AuthState) => boolean): Promise<AuthState> {
  return new Promise((resolve) => {
    const check = () => {
      const state = auth.getState();
      if (ready(state)) {
        unsubscribe();
        resolve(state);
      }
    };
    const unsubscribe = auth.subscribe(check);
    check();
  });
}

async function eventually(check: () => boolean): Promise<void> {
  for (let turn = 0; turn < 50; turn++) {
    if (check()) return;
    await new Promise((resolve) => setImmediate(resolve));
  }
  throw new Error('Still not true after 50 turns of the event loop');
}

const settled = (state: AuthState) => !state.initializing;

describe('createAuthSession', () => {
  it('loads the profile of the session stored on the device', async () => {
    serve({ profiles: new Map([['u1', profileOf('u1')]]) });
    const { auth } = start('u1');

    expect(auth.getState().initializing).toBe(true);
    const state = await until(auth, settled);

    expect(state.session?.user.id).toBe('u1');
    expect(state.profile?.username).toBe('user-u1');
    expect(state.user).toEqual({ userId: 'u1', timeZone: zone });
  });

  it('reads the profile again, twice, before giving up on it', async () => {
    const backend: Backend = { profiles: new Map([['u1', profileOf('u1')]]), failReads: 2 };
    const requests = serve(backend);
    const { auth } = start('u1');

    const state = await until(auth, settled);

    expect(state.profile?.username).toBe('user-u1');
    expect(state.profileError).toBeNull();
    expect(requests.filter(isProfileRead)).toHaveLength(3);
  });

  it('settles with the failure, not with an empty profile, once the reads give up', async () => {
    const backend: Backend = { profiles: new Map([['u1', profileOf('u1')]]), failReads: 3 };
    const requests = serve(backend);
    const { auth } = start('u1');

    const state = await until(auth, settled);

    expect(state.session?.user.id).toBe('u1');
    expect(state.profile).toBeNull();
    expect(state.profileError).toMatchObject({ message: 'server down' });
    expect(requests.filter(isProfileRead)).toHaveLength(3);
  });

  it('keeps the failure while a retry reads the profile, and forgets it once the profile arrives', async () => {
    const backend: Backend = { profiles: new Map([['u1', profileOf('u1')]]), failReads: 3 };
    serve(backend);
    const { auth } = start('u1');
    await until(auth, settled);

    const retrying = auth.retryProfile();

    expect(auth.getState().profileError).toMatchObject({ message: 'server down' });
    await retrying;
    expect(auth.getState()).toMatchObject({
      profile: { username: 'user-u1' },
      profileError: null,
      user: { userId: 'u1', timeZone: zone },
    });
  });

  it('fails again when a retry cannot read the profile either', async () => {
    const backend: Backend = { profiles: new Map([['u1', profileOf('u1')]]), failReads: 6 };
    serve(backend);
    const { auth } = start('u1');
    await until(auth, settled);

    await auth.retryProfile();

    expect(auth.getState().profile).toBeNull();
    expect(auth.getState().profileError).toMatchObject({ message: 'server down' });
  });

  it('settles with an empty profile and no failure when the User has no profile row', async () => {
    serve({ profiles: new Map() });
    const { auth } = start('u1');

    const state = await until(auth, settled);

    expect(state).toMatchObject({ profile: null, profileError: null });
  });

  it('settles with nobody signed in when no session is stored', async () => {
    const requests = serve({ profiles: new Map() });
    const { auth } = start();

    const state = await until(auth, settled);

    expect(state).toMatchObject({ session: null, profile: null, user: null });
    expect(requests).toEqual([]);
  });

  it('brings the stored time zone in line with the device, silently', async () => {
    const backend = {
      profiles: new Map([['u1', profileOf('u1', { timezone: 'America/New_York' })]]),
    };
    const requests = serve(backend);
    const { auth } = start('u1');

    const state = await until(auth, settled);

    expect(state.profile?.timezone).toBe('America/New_York');
    await eventually(() => requests.some(isPatch));
    expect(requests.filter(isPatch).map((r) => r.body)).toEqual([{ timezone: zone }]);
  });

  it('leaves a time zone that already matches the device alone', async () => {
    const requests = serve({ profiles: new Map([['u1', profileOf('u1')]]) });
    const { auth } = start('u1');

    await until(auth, settled);

    await expect(eventually(() => requests.some(isPatch))).rejects.toThrow();
  });

  it('shows a profile change at once', async () => {
    const backend = { profiles: new Map([['u1', profileOf('u1')]]) };
    serve(backend);
    const { auth } = start('u1');
    await until(auth, settled);

    const saving = auth.updateProfile({ theme_preference: 'dark' });

    expect(auth.getState().profile?.theme_preference).toBe('dark');
    await saving;
    expect(backend.profiles.get('u1')?.theme_preference).toBe('dark');
  });

  it('rolls a refused profile change back to what is stored, and fails', async () => {
    const backend: Backend = { profiles: new Map([['u1', profileOf('u1')]]) };
    serve(backend);
    const { auth } = start('u1');
    await until(auth, settled);
    backend.refuseUpdates = 403;

    const saving = auth.updateProfile({ theme_preference: 'dark' });

    expect(auth.getState().profile?.theme_preference).toBe('dark');
    await expect(saving).rejects.toMatchObject({ message: 'refused' });
    expect(auth.getState().profile?.theme_preference).toBe('system');
  });

  it('fails a Username another User holds as taken, and keeps the one stored', async () => {
    const backend: Backend = { profiles: new Map([['u1', profileOf('u1')]]) };
    serve(backend);
    const { auth } = start('u1');
    await until(auth, settled);
    backend.refuseUpdates = 409;
    backend.refusal = {
      code: '23505',
      message: 'duplicate key value violates unique constraint "profiles_username_lower_key"',
    };

    const saving = auth.updateProfile({ username: 'Marin' });

    expect(auth.getState().profile?.username).toBe('user-u1');
    await expect(saving.catch(isUsernameTaken)).resolves.toBe(true);
    expect(auth.getState().profile?.username).toBe('user-u1');
  });

  it('shows a new Username once the database holds it, with the rest of the change at once', async () => {
    const backend: Backend = { profiles: new Map([['u1', profileOf('u1')]]) };
    serve(backend);
    const { auth } = start('u1');
    await until(auth, settled);

    const saving = auth.updateProfile({ username: 'marin', theme_preference: 'dark' });

    expect(auth.getState().profile).toMatchObject({
      username: 'user-u1',
      theme_preference: 'dark',
    });
    await saving;
    expect(auth.getState().profile).toMatchObject({ username: 'marin', theme_preference: 'dark' });
  });

  it('rolls a refused profile change back even when the profile cannot be read again', async () => {
    const backend: Backend = { profiles: new Map([['u1', profileOf('u1')]]) };
    serve(backend);
    const { auth } = start('u1');
    await until(auth, settled);
    backend.refuseUpdates = 403;
    backend.failReads = 3;

    await expect(auth.updateProfile({ theme_preference: 'dark' })).rejects.toMatchObject({
      message: 'refused',
    });

    expect(auth.getState().profile?.theme_preference).toBe('system');
  });

  it('keeps the cached lists of the User already signed in on the device', async () => {
    serve({ profiles: new Map([['u1', profileOf('u1')]]) });
    const { auth, queryClient, dropPersistedCache } = start('u1');

    await until(auth, settled);
    await until(auth, (state) => state.profile !== null);

    expect(queryClient.getQueryData(['entries'])).toEqual(['cached']);
    expect(dropPersistedCache).not.toHaveBeenCalled();
  });

  it('empties the cache, on disk too, when someone else signs in', async () => {
    serve({ profiles: new Map([['u2', profileOf('u2')]]) });
    const { auth, client, queryClient, dropPersistedCache } = start();
    await until(auth, settled);

    await client.auth.signInWithPassword({ email: 'u2@example.com', password: 'secret' });
    const state = await until(auth, (s) => s.profile !== null);

    expect(state.user).toEqual({ userId: 'u2', timeZone: zone });
    expect(queryClient.getQueryData(['entries'])).toBeUndefined();
    expect(dropPersistedCache).toHaveBeenCalledTimes(1);
  });

  it('keeps the cache when someone with no session becomes a Guest on their first write', async () => {
    serve({ profiles: new Map([['guest', profileOf('guest', { username: null })]]) });
    const { auth, client, queryClient, dropPersistedCache } = start();
    await until(auth, settled);

    await client.auth.signInAnonymously();
    const state = await until(auth, (s) => s.profile !== null);

    expect(state.user).toEqual({ userId: 'guest', timeZone: zone });
    expect(queryClient.getQueryData(['entries'])).toEqual(['cached']);
    expect(dropPersistedCache).not.toHaveBeenCalled();
  });

  it('keeps the Guest’s lists and profile when their confirmed e-mail makes them a User', async () => {
    serve({ profiles: new Map([['guest', profileOf('guest', { username: null })]]) });
    const { auth, client, queryClient, dropPersistedCache } = start();
    await until(auth, settled);
    await client.auth.signInAnonymously();
    await until(auth, (s) => s.profile?.id === 'guest');
    queryClient.setQueryData(['entries'], ['the Guest’s']);

    await client.auth.refreshSession();
    const state = await until(auth, (s) => s.session?.user.is_anonymous !== true);

    expect(state.user).toEqual({ userId: 'guest', timeZone: zone });
    expect(state.profile?.id).toBe('guest');
    expect(queryClient.getQueryData(['entries'])).toEqual(['the Guest’s']);
    expect(dropPersistedCache).not.toHaveBeenCalled();
  });

  it('empties the cache when a Guest signs in to an account', async () => {
    serve({
      profiles: new Map([
        ['guest', profileOf('guest', { username: null })],
        ['u2', profileOf('u2')],
      ]),
    });
    const { auth, client, queryClient } = start();
    await until(auth, settled);
    await client.auth.signInAnonymously();
    await until(auth, (s) => s.profile?.id === 'guest');
    queryClient.setQueryData(['entries'], ['the Guest’s']);

    await client.auth.signInWithPassword({ email: 'u2@example.com', password: 'secret' });
    await until(auth, (s) => s.profile?.id === 'u2');

    expect(queryClient.getQueryData(['entries'])).toBeUndefined();
  });

  it('signs out, tracking signed_out for the account that left, and empties the cache', async () => {
    const requests = serve({ profiles: new Map([['u1', profileOf('u1')]]) });
    const { auth, queryClient, dropPersistedCache, track } = start('u1');
    await until(auth, settled);
    track.mockImplementation(() => {
      expect(requests.some((r) => r.path.startsWith('/auth/v1/logout'))).toBe(false);
    });

    await auth.signOut();
    const state = await until(auth, (s) => s.session === null);

    expect(track.mock.calls).toEqual([['signed_out']]);
    expect(requests.some((r) => r.path.startsWith('/auth/v1/logout'))).toBe(true);
    expect(state).toMatchObject({ session: null, profile: null, user: null });
    expect(queryClient.getQueryData(['entries'])).toBeUndefined();
    expect(dropPersistedCache).toHaveBeenCalledTimes(1);
  });

  it('deletes this device’s push token before signing out', async () => {
    const requests = serve({ profiles: new Map([['u1', profileOf('u1')]]) });
    const { auth } = start('u1', 'ExponentPushToken[phone]');
    await until(auth, settled);

    await auth.signOut();

    const paths = requests.map((r) => `${r.method} ${decodeURIComponent(r.path)}`);
    const deletion = paths.findIndex((p) => p.startsWith('DELETE /rest/v1/push_tokens'));
    expect(paths[deletion]).toContain('token=eq.ExponentPushToken[phone]');
    expect(paths.findIndex((p) => p.includes('/auth/v1/logout'))).toBeGreaterThan(deletion);
  });

  it('still signs out when this device’s push token could not be deleted', async () => {
    const requests = serve({
      profiles: new Map([['u1', profileOf('u1')]]),
      failPushTokenDeletes: true,
    });
    const { auth } = start('u1', 'ExponentPushToken[phone]');
    await until(auth, settled);

    await auth.signOut();
    const state = await until(auth, (s) => s.session === null);

    expect(requests.some((r) => r.path.startsWith('/rest/v1/push_tokens'))).toBe(true);
    expect(requests.some((r) => r.path.startsWith('/auth/v1/logout'))).toBe(true);
    expect(state.user).toBeNull();
  });

  it('sends no push_tokens request when this device registered no token', async () => {
    const requests = serve({ profiles: new Map([['u1', profileOf('u1')]]) });
    const { auth } = start('u1');
    await until(auth, settled);

    await auth.signOut();

    expect(requests.some((r) => r.path.startsWith('/rest/v1/push_tokens'))).toBe(false);
    expect(requests.some((r) => r.path.startsWith('/auth/v1/logout'))).toBe(true);
  });

  it('deletes the account, then signs out and empties the cache without tracking it', async () => {
    const requests = serve({ profiles: new Map([['u1', profileOf('u1')]]) });
    const { auth, queryClient, dropPersistedCache, track } = start('u1');
    await until(auth, settled);

    await auth.deleteAccount();
    const state = await until(auth, (s) => s.session === null);

    const paths = requests.map((r) => r.path);
    const deletion = paths.indexOf('/functions/v1/delete-account');
    expect(deletion).toBeGreaterThan(-1);
    expect(paths.findIndex((p) => p.startsWith('/auth/v1/logout'))).toBeGreaterThan(deletion);
    expect(track).not.toHaveBeenCalled();
    expect(state).toMatchObject({ session: null, profile: null, user: null });
    expect(queryClient.getQueryData(['entries'])).toBeUndefined();
    expect(dropPersistedCache).toHaveBeenCalledTimes(1);
  });

  it('stays signed in, with its cache, when the account could not be deleted', async () => {
    const requests = serve({ profiles: new Map([['u1', profileOf('u1')]]), refuseDeletion: 500 });
    const { auth, queryClient } = start('u1');
    await until(auth, settled);

    await expect(auth.deleteAccount()).rejects.toThrow();

    expect(requests.some((r) => r.path.startsWith('/auth/v1/logout'))).toBe(false);
    expect(auth.getState().user).toEqual({ userId: 'u1', timeZone: zone });
    expect(queryClient.getQueryData(['entries'])).toEqual(['cached']);
  });
});

function isProfileRead(request: SupabaseRequest) {
  return request.method === 'GET' && request.path.startsWith('/rest/v1/profiles');
}

function isPatch(request: SupabaseRequest) {
  return request.method === 'PATCH';
}
