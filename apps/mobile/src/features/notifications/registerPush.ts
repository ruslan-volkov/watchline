import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import type { Client, Track } from '@watchline/client';
import { attemptPushRegistration, type PushRegistrationResult } from '@watchline/domain';

export type { PushRegistrationResult };

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

function getProjectId(): string | undefined {
  return (
    Constants.expoConfig?.extra?.eas?.projectId ??
    (Constants as unknown as { easConfig?: { projectId?: string } }).easConfig?.projectId
  );
}

export function registerForPushNotifications(
  client: Client,
  userId: string,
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
        name: 'Digest quotidien',
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    },
    getToken: async (projectId) => (await Notifications.getExpoPushTokenAsync({ projectId })).data,
    saveToken: async (token) => {
      const { error } = await client
        .from('push_tokens')
        .upsert(
          { user_id: userId, token, platform: Platform.OS },
          { onConflict: 'user_id,token', ignoreDuplicates: true },
        );
      return { error };
    },
  });
}
