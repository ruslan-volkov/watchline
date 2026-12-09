import type { Area, Destination } from '@watchline/domain';
import type { Href } from 'expo-router';

/** Where Expo Router's segments put a person, for the navigation guard. */
export function areaOf(segments: string[]): Area {
  if (segments.length === 0) return 'root';
  if (segments[0] !== '(auth)') return 'app';
  return segments[1] === 'onboarding' ? 'onboarding' : 'auth';
}

const redirects: Record<Destination, Href | null> = {
  wait: null,
  error: null,
  stay: null,
  signIn: '/(auth)/sign-in',
  onboarding: '/(auth)/onboarding',
  app: '/(tabs)',
};

/** The route the guard's answer sends a person to, or null when they stay put. */
export function redirectFor(destination: Destination): Href | null {
  return redirects[destination];
}
