import type { Href } from 'expo-router';

import { RECOMMENDATIONS_ROUTE } from '@/features/recommendations/route';

const ROUTES: Record<string, Href> = {
  digest: '/(tabs)',
  recommendation: RECOMMENDATIONS_ROUTE,
  friend_request: '/friends',
  friend_accepted: '/friends',
};

export function pushRoute(data: Record<string, unknown> | null | undefined): Href | null {
  const type = data?.type;
  return (typeof type === 'string' && ROUTES[type]) || null;
}
