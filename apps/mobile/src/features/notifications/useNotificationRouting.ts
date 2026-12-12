import { useQueryClient } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { recommendationKeys } from '@watchline/client';
import { createTapRoutes } from './tapRoutes';

export function useNotificationRouting(signedInAndOnboarded: boolean) {
  const router = useRouter();
  const qc = useQueryClient();
  // Outlives the effect: a tap stays the last response across a sign-out and back in.
  const [routeOf] = useState(createTapRoutes);

  useEffect(() => {
    if (!signedInAndOnboarded) return;

    const open = (response: Notifications.NotificationResponse) => {
      const route = routeOf(response);
      if (route) router.push(route);
    };
    const refresh = () => qc.invalidateQueries({ queryKey: recommendationKeys.all });

    const last = Notifications.getLastNotificationResponse();
    if (last) open(last);

    const tapped = Notifications.addNotificationResponseReceivedListener(open);
    const received = Notifications.addNotificationReceivedListener(refresh);
    const foreground = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refresh();
    });
    return () => {
      tapped.remove();
      received.remove();
      foreground.remove();
    };
  }, [signedInAndOnboarded, router, qc, routeOf]);
}
