import type { Area, Destination } from '@watchline/domain';

/** The web's pages the navigation guard sends people to. */
export const paths = {
  signIn: '/sign-in',
  accountSetup: '/account-setup',
  home: '/',
} as const;

export type GuardPath = (typeof paths)[keyof typeof paths];

/** The pages anyone may see with no session (ADR 0007): Trending at `/`, Media Search and
 *  a Media's details. A passer-by becomes a Guest only on their first write. */
const OPEN_PAGES = [/^\/$/, /^\/search$/, /^\/media\/[^/]+\/[^/]+$/];

/** Where a page's path puts a person, for the navigation guard. The web has no entry
 *  screen of its own: `/` is the app. */
export function areaOf(pathname: string): Area {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if (path === paths.signIn) return 'auth';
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
