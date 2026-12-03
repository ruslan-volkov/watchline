import { useQueryClient } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { recommendationKeys } from '@/features/recommendations/recommendationKeys';
import { createTapRoutes } from './tapRoutes';

/**
 * Opens the right screen when a push is tapped, and keeps the recommendations badge
 * current, since a recommendation lands without the app doing anything.
 *
 * `ready`: the user is signed in and onboarded. Before that, a push tapped from a cold
 * start would race the redirects of useProtectedRoute.
 */
export function useNotificationRouting(ready: boolean) {
  const router = useRouter();
  const qc = useQueryClient();
  // Outlives the effect: a tap stays the last response when `ready` comes back.
  const [routeOf] = useState(createTapRoutes);

  useEffect(() => {
    if (!ready) return;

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
  }, [ready, router, qc, routeOf]);
}
