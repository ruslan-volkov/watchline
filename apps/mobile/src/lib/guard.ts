import type { Area, Destination } from '@watchline/domain';
import type { Href } from 'expo-router';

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

export function redirectFor(destination: Destination): Href | null {
  return redirects[destination];
}
