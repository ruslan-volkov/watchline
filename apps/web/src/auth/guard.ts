import type { Area, Destination } from '@watchline/domain';

import { SEARCH_PATH } from '../search/searchParams';

/** The web's pages the navigation guard sends people to. */
export const paths = {
  signIn: '/sign-in',
  signUp: '/sign-up',
  accountSetup: '/account-setup',
  home: '/',
} as const;

/** The page an e-mail confirmation link leads back to, which signs the User in from it. */
export const CONFIRM_PATH = '/confirm';

/** Where a confirmation e-mail sent from the page at `origin` leads back to: the same
 *  browser, which holds a Guest's trial (ADR 0007). */
export function confirmationUrl(origin: string): string {
  return `${origin}${CONFIRM_PATH}`;
}

export type GuardPath = (typeof paths)[keyof typeof paths];

/** A Media's details page, as the router declares it. */
export const MEDIA_PATH = '/media/$type/$tmdbId';

/** Matches the paths a route declaration covers: each `$param` stands for one segment. */
function routePattern(route: string): RegExp {
  return new RegExp(`^${route.replace(/\$[^/]+/g, '[^/]+')}$`);
}

/** The pages anyone may see with no session (ADR 0007): Trending at `/`, Media Search and
 *  a Media's details. A passer-by becomes a Guest only on their first write. Built from the
 *  router's own paths, so renaming a route can't quietly close it. */
const OPEN_PAGES = [paths.home, SEARCH_PATH, MEDIA_PATH].map(routePattern);

/** Where a page's path puts a person, for the navigation guard. The web has no entry
 *  screen of its own: `/` is the app. */
export function areaOf(pathname: string): Area {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if (path === paths.signIn || path === paths.signUp || path === CONFIRM_PATH) return 'auth';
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

/** The page the guard's answer sends a person to, or null when they stay put. */
export function redirectFor(destination: Destination): GuardPath | null {
  return redirects[destination];
}
