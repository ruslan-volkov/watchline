import type { Client } from '@watchline/client';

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

function clientAnswering(error: { message: string } | null) {
  const rpc = jest.fn(async () => ({ data: null, error }));
  return { client: { rpc } as unknown as Client, rpc };
}

describe('registeredPushToken: the token sign-out forgets', () => {
  it('is the token once register_push_token has saved it', async () => {
    const { registerForPushNotifications, registeredPushToken } = freshRegisterPush();
    const { client, rpc } = clientAnswering(null);

    await expect(registerForPushNotifications(client, jest.fn())).resolves.toBe('registered');

    expect(rpc).toHaveBeenCalledWith('register_push_token', {
      p_token: 'ExponentPushToken[phone]',
      p_platform: expect.any(String),
    });
    expect(registeredPushToken()).toBe('ExponentPushToken[phone]');
  });

  it('stays null when register_push_token fails', async () => {
    const { registerForPushNotifications, registeredPushToken } = freshRegisterPush();
    const { client } = clientAnswering({ message: 'guest_not_allowed' });

    await expect(registerForPushNotifications(client, jest.fn())).resolves.toBe('write-failed');

    expect(registeredPushToken()).toBeNull();
  });
});
