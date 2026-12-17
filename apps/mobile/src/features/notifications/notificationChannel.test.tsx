import type { Language } from '@watchline/i18n';
import * as Notifications from 'expo-notifications';
import { act } from 'react';
import { Platform } from 'react-native';
import { createRoot } from 'test-renderer';

import { useNotificationChannelFollowsLanguage } from './notificationChannel';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

jest.mock('expo-notifications', () => ({
  getNotificationChannelAsync: jest.fn(),
  setNotificationChannelAsync: jest.fn(async () => null),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  getExpoPushTokenAsync: jest.fn(),
  AndroidImportance: { DEFAULT: 3 },
}));

function onPlatform(os: typeof Platform.OS) {
  jest.replaceProperty(Platform, 'OS', os);
}

function channelExists(exists: boolean) {
  jest
    .mocked(Notifications.getNotificationChannelAsync)
    .mockResolvedValue(exists ? ({ id: 'default' } as Notifications.NotificationChannel) : null);
}

function Probe({ language }: { language: Language }) {
  useNotificationChannelFollowsLanguage(language);
  return null;
}

async function phoneIn(language: Language) {
  const root = createRoot();
  const speak = async (next: Language) => {
    await act(async () => root.render(<Probe language={next} />));
  };
  await speak(language);
  return { speak };
}

const channelNames = () =>
  jest
    .mocked(Notifications.setNotificationChannelAsync)
    .mock.calls.map(([id, { name }]) => [id, name]);

beforeEach(() => jest.clearAllMocks());

describe('useNotificationChannelFollowsLanguage: the Android channel’s name', () => {
  it('is set in the Language once known, and again under the same id when it changes', async () => {
    onPlatform('android');
    channelExists(true);

    const phone = await phoneIn('fr');
    await phone.speak('en');
    await phone.speak('fr');

    expect(channelNames()).toEqual([
      ['default', 'Digest quotidien'],
      ['default', 'Daily digest'],
      ['default', 'Digest quotidien'],
    ]);
  });

  it('is renamed without running push registration again', async () => {
    onPlatform('android');
    channelExists(true);

    const phone = await phoneIn('fr');
    await phone.speak('en');

    expect(Notifications.getPermissionsAsync).not.toHaveBeenCalled();
    expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(Notifications.getExpoPushTokenAsync).not.toHaveBeenCalled();
  });

  it('is left for push registration to create when there is no channel yet', async () => {
    onPlatform('android');
    channelExists(false);

    const phone = await phoneIn('fr');
    await phone.speak('en');

    expect(Notifications.setNotificationChannelAsync).not.toHaveBeenCalled();
  });

  it('is not touched on iOS, which has no channels', async () => {
    onPlatform('ios');
    channelExists(true);

    const phone = await phoneIn('fr');
    await phone.speak('en');

    expect(Notifications.getNotificationChannelAsync).not.toHaveBeenCalled();
    expect(Notifications.setNotificationChannelAsync).not.toHaveBeenCalled();
  });
});
