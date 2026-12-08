import { createRootRoute, createRoute, createRouter } from '@tanstack/react-router';

import { paths } from './auth/guard';
import { AccountSetupPage } from './routes/AccountSetupPage';
import { HomePage } from './routes/HomePage';
import { Root } from './routes/Root';
import { SignedInLayout } from './routes/SignedInLayout';
import { SignInPage } from './routes/SignInPage';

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

export const router = createRouter({
  routeTree: rootRoute.addChildren([
    signInRoute,
    accountSetupRoute,
    signedInRoute.addChildren([homeRoute]),
  ]),
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
