import { createRootRoute, createRoute, createRouter } from '@tanstack/react-router';

import { paths } from './auth/guard';
import { AccountSetupPage } from './routes/AccountSetupPage';
import { HomePage } from './routes/HomePage';
import { MediaPage } from './routes/MediaPage';
import { Root } from './routes/Root';
import { SearchPage } from './routes/SearchPage';
import { SignedInLayout } from './routes/SignedInLayout';
import { SignInPage } from './routes/SignInPage';
import { readSearch, SEARCH_PATH, searchParams, writeSearch } from './search/searchParams';

const rootRoute = createRootRoute({ component: Root });

const signInRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: paths.signIn,
  component: SignInPage,
});

const accountSetupRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: paths.accountSetup,
  component: AccountSetupPage,
});

const signedInRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: 'signedIn',
  component: SignedInLayout,
});

const homeRoute = createRoute({
  getParentRoute: () => signedInRoute,
  path: paths.home,
  component: HomePage,
});

const searchRoute = createRoute({
  getParentRoute: () => signedInRoute,
  path: SEARCH_PATH,
  validateSearch: searchParams,
  component: SearchPage,
});

const mediaRoute = createRoute({
  getParentRoute: () => signedInRoute,
  path: '/media/$type/$tmdbId',
  component: MediaPage,
});

export const router = createRouter({
  routeTree: rootRoute.addChildren([
    signInRoute,
    accountSetupRoute,
    signedInRoute.addChildren([homeRoute, searchRoute, mediaRoute]),
  ]),
  parseSearch: readSearch,
  stringifySearch: writeSearch,
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
