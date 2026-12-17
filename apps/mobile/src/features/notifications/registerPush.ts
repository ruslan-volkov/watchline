import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import type { Client, Track } from '@watchline/client';
import { attemptPushRegistration, type PushRegistrationResult } from '@watchline/domain';

import { i18n } from '@/lib/i18n';

export type { PushRegistrationResult };

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

let registeredToken: string | null = null;

export function registeredPushToken(): string | null {
  return registeredToken;
}

function getProjectId(): string | undefined {
  return (
    Constants.expoConfig?.extra?.eas?.projectId ??
    (Constants as unknown as { easConfig?: { projectId?: string } }).easConfig?.projectId
  );
}

export function registerForPushNotifications(
  client: Client,
  track: Track,
): Promise<PushRegistrationResult> {
  let permissionsBeforePrompt: Notifications.NotificationPermissionsStatus | undefined;

  return attemptPushRegistration({
    isDevice: Device.isDevice,
    projectId: getProjectId(),
    getPermissions: async () =>
      (permissionsBeforePrompt = await Notifications.getPermissionsAsync()),
    requestPermissions: async () => {
      const promptable = permissionsBeforePrompt?.canAskAgain ?? true;
      const status = await Notifications.requestPermissionsAsync();
      // Only when the system prompt actually appeared — recording the already
      // granted case, or the instant refusal iOS returns once the permission
      // has been denied, would drown the accept rate in noise. The attempt is
      // retried on every foreground, so that would be every return to the app.
      if (promptable) track('push_registration', { granted: status.granted });
      return status;
    },
    prepareChannel: async () => {
      if (Platform.OS !== 'android') return;
      await Notifications.setNotificationChannelAsync('default', {
        name: i18n.t('push.channel'),
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    },
    getToken: async (projectId) => (await Notifications.getExpoPushTokenAsync({ projectId })).data,
    saveToken: async (token) => {
      const { error } = await client.rpc('register_push_token', {
        p_token: token,
        p_platform: Platform.OS,
      });
      if (!error) registeredToken = token;
      return { error };
    },
  });
}
