import type { Area, Destination } from '@watchline/domain';

import { SEARCH_PATH } from '../search/searchParams';

export const paths = {
  signIn: '/sign-in',
  signUp: '/sign-up',
  accountSetup: '/account-setup',
  home: '/',
} as const;

export const CONFIRM_PATH = '/confirm';

export const PRIVACY_PATH = '/privacy';

export function confirmationUrl(origin: string): string {
  return `${origin}${CONFIRM_PATH}`;
}

export type GuardPath = (typeof paths)[keyof typeof paths];

export const MEDIA_PATH = '/media/$type/$tmdbId';

function routePattern(route: string): RegExp {
  return new RegExp(`^${route.replace(/\$[^/]+/g, '[^/]+')}$`);
}

const OPEN_PAGES = [paths.home, SEARCH_PATH, MEDIA_PATH].map(routePattern);

export function areaOf(pathname: string): Area {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if (path === paths.signIn || path === paths.signUp || path === CONFIRM_PATH) return 'auth';
  if (path === PRIVACY_PATH) return 'public';
  if (path === paths.accountSetup) return 'onboarding';
  if (OPEN_PAGES.some((page) => page.test(path))) return 'open';
  return 'app';
}

const redirects: Record<Destination, GuardPath | null> = {
  wait: null,
  error: null,
  stay: null,
  signIn: paths.signIn,
  onboarding: paths.accountSetup,
  app: paths.home,
};

export function redirectFor(destination: Destination): GuardPath | null {
  return redirects[destination];
}
