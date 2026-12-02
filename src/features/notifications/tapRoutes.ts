import type { NotificationResponse } from 'expo-notifications';
import type { Href } from 'expo-router';

import { pushRoute } from './pushRoute';

/**
 * Where each tapped push leads, once. A cold start can report the same tap twice: as the
 * last response and to the listener. It also stays the last response when the user signs
 * out and back in. Tapping it again then leads nowhere (`null`).
 */
export function createTapRoutes(): (response: NotificationResponse) => Href | null {
  let handled: string | null = null;
  return (response) => {
    const { identifier, content } = response.notification.request;
    if (handled === identifier) return null;
    handled = identifier;
    return pushRoute(content.data);
  };
}
