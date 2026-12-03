import type { NotificationResponse } from 'expo-notifications';

import { createTapRoutes } from './tapRoutes';

function tap(identifier: string, data: Record<string, unknown>): NotificationResponse {
  return {
    notification: { request: { identifier, content: { data } } },
  } as unknown as NotificationResponse;
}

describe('createTapRoutes', () => {
  it('opens the screen of the tapped push', () => {
    const routeOf = createTapRoutes();
    expect(routeOf(tap('a', { type: 'recommendation' }))).toBe('/recommendations');
    expect(routeOf(tap('b', { type: 'friend_request' }))).toBe('/friends');
  });

  it('opens a push once, when a cold start reports the same tap twice', () => {
    const routeOf = createTapRoutes();
    expect(routeOf(tap('a', { type: 'recommendation' }))).toBe('/recommendations');
    expect(routeOf(tap('a', { type: 'recommendation' }))).toBeNull();
  });

  it('opens the same kind of push again when it is a new one', () => {
    const routeOf = createTapRoutes();
    routeOf(tap('a', { type: 'digest' }));
    expect(routeOf(tap('b', { type: 'digest' }))).toBe('/(tabs)');
  });

  it('stays put on a push with no screen of its own', () => {
    expect(createTapRoutes()(tap('a', { type: 'download' }))).toBeNull();
  });
});
