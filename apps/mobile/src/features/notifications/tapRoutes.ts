import type { NotificationResponse } from 'expo-notifications';
import type { Href } from 'expo-router';

import { pushRoute } from './pushRoute';

export function createTapRoutes(): (response: NotificationResponse) => Href | null {
  let handled: string | null = null;
  return (response) => {
    const { identifier, content } = response.notification.request;
    if (handled === identifier) return null;
    handled = identifier;
    return pushRoute(content.data);
  };
}
