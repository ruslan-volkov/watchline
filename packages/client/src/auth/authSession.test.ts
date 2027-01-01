import { isUsernameTaken } from '@watchline/domain';
import type { SupabaseRequest } from '../fakeSupabase';
import {
  type Backend,
  eventually,
  profileOf,
  serve,
  settled,
  start,
  stopAuthSessions,
  until,
  zone,
} from './fakeAuthBackend';

afterEach(stopAuthSessions);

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

  it('settles with a failure when the User has no profile row, and a retry finds one added since', async () => {
    const backend: Backend = { profiles: new Map() };
    const requests = serve(backend);
    const { auth } = start('u1');

    const state = await until(auth, settled);

    expect(state.profile).toBeNull();
    expect(state.profileError).toMatchObject({ name: 'ProfileMissingError' });
    expect(requests.filter(isProfileRead)).toHaveLength(3);

    backend.profiles.set('u1', profileOf('u1'));
    await auth.retryProfile();

    expect(auth.getState()).toMatchObject({ profile: { username: 'user-u1' }, profileError: null });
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

  it('rolls a change that reaches no row back to what is stored, and fails', async () => {
    const backend: Backend = { profiles: new Map([['u1', profileOf('u1')]]) };
    serve(backend);
    const { auth } = start('u1');
    await until(auth, settled);
    backend.updatesReachingNoRow = 2;

    const saving = auth.updateProfile({ username: 'marin', theme_preference: 'dark' });

    expect(auth.getState().profile?.theme_preference).toBe('dark');
    await expect(saving).rejects.toThrow();
    expect(auth.getState().profile).toMatchObject({
      username: 'user-u1',
      theme_preference: 'system',
    });
  });

  it('saves a Username sent before the session of a Guest who just signed up is refreshed', async () => {
    const backend: Backend = { profiles: new Map([['u1', profileOf('u1', { username: null })]]) };
    const requests = serve(backend);
    const { auth } = start('u1');
    await until(auth, settled);
    backend.updatesReachingNoRow = 1;

    await auth.updateProfile({ username: 'marin' });

    expect(requests.some(isRefresh)).toBe(true);
    expect(backend.profiles.get('u1')?.username).toBe('marin');
    expect(auth.getState().profile?.username).toBe('marin');
  });

  it('keeps a Username saved after a session refresh when the read the refresh started lands later', async () => {
    const backend: Backend = { profiles: new Map([['u1', profileOf('u1', { username: null })]]) };
    serve(backend);
    const { auth } = start('u1');
    await until(auth, settled);
    backend.updatesReachingNoRow = 1;
    const readLandsLate = holdProfileReadsAfterRefresh();

    const saving = auth.updateProfile({ username: 'marin', theme_preference: 'dark' });
    await readLandsLate.held;
    await new Promise((resolve) => setTimeout(resolve, 0));
    readLandsLate.release();
    await saving;
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(auth.getState().profile).toMatchObject({ username: 'marin', theme_preference: 'dark' });
  });

  it('fails a Guest’s profile change without refreshing their session', async () => {
    const backend: Backend = { profiles: new Map([['guest', profileOf('guest')]]) };
    const requests = serve(backend);
    const { auth, client } = start();
    await until(auth, settled);
    await client.auth.signInAnonymously();
    await until(auth, (s) => s.profile?.id === 'guest');
    backend.updatesReachingNoRow = 1;

    await expect(auth.updateProfile({ theme_preference: 'dark' })).rejects.toThrow();

    expect(requests.some(isRefresh)).toBe(false);
    expect(auth.getState().profile?.theme_preference).toBe('system');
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
});

function isProfileRead(request: SupabaseRequest) {
  return request.method === 'GET' && request.path.startsWith('/rest/v1/profiles');
}

function isPatch(request: SupabaseRequest) {
  return request.method === 'PATCH';
}

function isRefresh(request: SupabaseRequest) {
  return request.path.includes('grant_type=refresh_token');
}

function holdProfileReadsAfterRefresh() {
  const send = global.fetch;
  let refreshed = false;
  let release = () => {};
  let markHeld = () => {};
  const held = new Promise<void>((resolve) => {
    markHeld = resolve;
  });
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  global.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    const method = init?.method ?? (input instanceof Request ? input.method : 'GET');
    const reply = await send(input, init);
    if (url.includes('grant_type=refresh_token')) refreshed = true;
    else if (refreshed && method === 'GET' && url.includes('/rest/v1/profiles')) {
      markHeld();
      await gate;
    }
    return reply;
  });
  return { held, release };
}
