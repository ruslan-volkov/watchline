import type { Language } from '@watchline/i18n';
import * as Notifications from 'expo-notifications';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { i18n } from '@/lib/i18n';

const CHANNEL_ID = 'default';

async function setChannel(language: string): Promise<void> {
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: i18n.t('push.channel', { lng: language }),
    importance: Notifications.AndroidImportance.DEFAULT,
  });
}

export async function prepareNotificationChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await setChannel(i18n.language);
}

export function useNotificationChannelFollowsLanguage(language: Language): void {
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    let current = true;
    void (async () => {
      const channel = await Notifications.getNotificationChannelAsync(CHANNEL_ID);
      if (channel && current) await setChannel(language);
    })().catch((error: unknown) => console.warn('[notification channel]', error));
    return () => {
      current = false;
    };
  }, [language]);
}
