import { QueryClient } from '@tanstack/react-query';

import type { Tables } from '@watchline/domain';
import { answerWith, memoryStorage, type SupabaseRequest } from '../fakeSupabase';
import { type Client, createClient } from '@watchline/client';
import { type AuthSession, type AuthState, createAuthSession } from './authSession';

const url = 'http://127.0.0.1:54321';
const sessionKey = 'sb-127-auth-token';
export const zone = 'Europe/Paris';

function user(id: string) {
  return { id, aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '' };
}

function sessionOf(userId: string) {
  return {
    access_token: `token-${userId}`,
    refresh_token: `refresh-${userId}`,
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    user: user(userId),
  };
}

export function profileOf(id: string, patch: Partial<Tables<'profiles'>> = {}): Tables<'profiles'> {
  return {
    id,
    username: `user-${id}`,
    timezone: zone,
    theme_preference: 'system',
    ...patch,
  } as Tables<'profiles'>;
}

export interface Backend {
  profiles: Map<string, Tables<'profiles'>>;
  refuseUpdates?: number;
  refusal?: { code: string; message: string };
  refuseDeletion?: number;
  failReads?: number;
  updatesReachingNoRow?: number;
  failPushTokenDeletes?: boolean;
  failLogout?: boolean;
}

export function serve(backend: Backend): SupabaseRequest[] {
  return answerWith((request) => {
    if (request.path.startsWith('/auth/v1/token?grant_type=refresh_token')) {
      const { refresh_token } = request.body as { refresh_token: string };
      const nowAUserIfTheyWereAGuest = sessionOf(refresh_token.replace('refresh-', ''));
      return { body: nowAUserIfTheyWereAGuest };
    }
    if (request.path.startsWith('/auth/v1/token')) {
      const { email } = request.body as { email: string };
      return { body: sessionOf(email.split('@')[0]) };
    }
    if (request.path.startsWith('/auth/v1/signup')) {
      const guest = sessionOf('guest');
      return { body: { ...guest, user: { ...guest.user, is_anonymous: true } } };
    }
    if (request.path.startsWith('/auth/v1/logout')) {
      return backend.failLogout ? { status: 500, body: {} } : { status: 204 };
    }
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
        if (backend.updatesReachingNoRow) {
          backend.updatesReachingNoRow--;
          return { body: [] };
        }
        if (!row || !id) return { body: [] };
        backend.profiles.set(id, { ...row, ...(request.body as object) });
        return { body: [{ id }] };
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

export function stopAuthSessions() {
  stop?.();
  client?.auth.stopAutoRefresh();
  for (const qc of queryClients.splice(0)) qc.clear();
  global.fetch = realFetch;
}

export function start(storedUserId?: string, pushToken: string | null = null) {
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
  const dropQueuedUsage = jest.fn();
  const auth = createAuthSession({
    client,
    queryClient,
    dropPersistedCache,
    timeZone: () => zone,
    track,
    profileRetryDelayMs: 0,
    pushToken: () => pushToken,
    dropQueuedUsage,
  });
  stop = auth.start();
  return {
    auth,
    client,
    queryClient,
    dropPersistedCache,
    track,
    dropQueuedUsage,
  };
}

export function until(auth: AuthSession, ready: (state: AuthState) => boolean): Promise<AuthState> {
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

export async function eventually(check: () => boolean): Promise<void> {
  for (let turn = 0; turn < 50; turn++) {
    if (check()) return;
    await new Promise((resolve) => setImmediate(resolve));
  }
  throw new Error('Still not true after 50 turns of the event loop');
}

export const settled = (state: AuthState) => !state.initializing;
