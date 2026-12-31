import { createClient } from '@watchline/client';
import { fakeFetch, jsonReply } from '@watchline/functions/_shared/fakeFetch';

jest.mock('expo-device', () => ({ isDevice: true }));
jest.mock('expo-constants', () => ({ expoConfig: { extra: { eas: { projectId: 'project' } } } }));
jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: jest.fn(async () => ({ granted: true, canAskAgain: true })),
  requestPermissionsAsync: jest.fn(async () => ({ granted: true })),
  setNotificationChannelAsync: jest.fn(),
  getExpoPushTokenAsync: jest.fn(async () => ({ data: 'ExponentPushToken[phone]' })),
  AndroidImportance: { DEFAULT: 3 },
}));

type RegisterPush = typeof import('./registerPush');

function freshRegisterPush(): RegisterPush {
  let module: RegisterPush | undefined;
  jest.isolateModules(() => {
    module = require('./registerPush');
  });
  if (!module) throw new Error('registerPush did not load');
  return module;
}

const realFetch = global.fetch;
afterEach(() => {
  global.fetch = realFetch;
});

function clientAnswering(reply: () => Response) {
  const { fetch, requests } = fakeFetch(reply);
  global.fetch = fetch;
  const client = createClient({
    url: 'http://localhost:54321',
    anonKey: 'anon',
    storage: { getItem: async () => null, setItem: async () => {}, removeItem: async () => {} },
  });
  return { client, requests };
}

describe('registeredPushToken: the token sign-out forgets', () => {
  it('is the token once register_push_token has saved it', async () => {
    const { registerForPushNotifications, registeredPushToken } = freshRegisterPush();
    const { client, requests } = clientAnswering(() => new Response(null, { status: 204 }));

    await expect(registerForPushNotifications(client, jest.fn())).resolves.toBe('registered');

    expect(requests.map(({ url, body }) => [url.pathname, body])).toEqual([
      [
        '/rest/v1/rpc/register_push_token',
        { p_token: 'ExponentPushToken[phone]', p_platform: expect.any(String) },
      ],
    ]);
    expect(registeredPushToken()).toBe('ExponentPushToken[phone]');
  });

  it('stays null when register_push_token fails', async () => {
    const { registerForPushNotifications, registeredPushToken } = freshRegisterPush();
    const { client } = clientAnswering(() =>
      jsonReply({ code: 'P0001', message: 'guest_not_allowed' }, { status: 400 }),
    );

    await expect(registerForPushNotifications(client, jest.fn())).resolves.toBe('write-failed');

    expect(registeredPushToken()).toBeNull();
  });
});
