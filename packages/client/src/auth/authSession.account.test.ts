import { profileOf, serve, settled, start, stopAuthSessions, until, zone } from './fakeAuthBackend';

afterEach(stopAuthSessions);

describe('signing out and deleting the account', () => {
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

  it('fails, still signed in, when the server could not sign out', async () => {
    serve({ profiles: new Map([['u1', profileOf('u1')]]), failLogout: true });
    const { auth } = start('u1');
    await until(auth, settled);

    await expect(auth.signOut()).rejects.toThrow();
    expect(auth.getState().user).toEqual({ userId: 'u1', timeZone: zone });
  });

  it('does not report a deleted account as a failed deletion when signing out fails', async () => {
    serve({ profiles: new Map([['u1', profileOf('u1')]]), failLogout: true });
    const { auth } = start('u1');
    await until(auth, settled);

    await expect(auth.deleteAccount()).resolves.toBeUndefined();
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

  it('drops the usage events still queued on the device once the account is deleted, before signing out, so none reach PostHog after it erased the person', async () => {
    const requests = serve({ profiles: new Map([['u1', profileOf('u1')]]) });
    const { auth, dropQueuedUsage } = start('u1');
    await until(auth, settled);
    const signedOutWhenUsageDropped: boolean[] = [];
    dropQueuedUsage.mockImplementation(() => {
      signedOutWhenUsageDropped.push(requests.some((r) => r.path.startsWith('/auth/v1/logout')));
    });

    await auth.deleteAccount();

    expect(dropQueuedUsage).toHaveBeenCalledTimes(1);
    expect(signedOutWhenUsageDropped).toEqual([false]);
  });

  it('keeps the queued usage events on sign-out', async () => {
    serve({ profiles: new Map([['u1', profileOf('u1')]]) });
    const { auth, dropQueuedUsage } = start('u1');
    await until(auth, settled);

    await auth.signOut();

    expect(dropQueuedUsage).not.toHaveBeenCalled();
  });

  it('stays signed in, with its cache, when the account could not be deleted', async () => {
    const requests = serve({ profiles: new Map([['u1', profileOf('u1')]]), refuseDeletion: 500 });
    const { auth, queryClient, dropQueuedUsage } = start('u1');
    await until(auth, settled);

    await expect(auth.deleteAccount()).rejects.toThrow();
    expect(dropQueuedUsage).not.toHaveBeenCalled();

    expect(requests.some((r) => r.path.startsWith('/auth/v1/logout'))).toBe(false);
    expect(auth.getState().user).toEqual({ userId: 'u1', timeZone: zone });
    expect(queryClient.getQueryData(['entries'])).toEqual(['cached']);
  });
});
