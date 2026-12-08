import { createRootRoute, createRoute, createRouter, Outlet } from '@tanstack/react-router';

import { PlaceholderPage } from './routes/PlaceholderPage';

const rootRoute = createRootRoute({ component: Outlet });

const placeholderRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: PlaceholderPage,
});

export const router = createRouter({ routeTree: rootRoute.addChildren([placeholderRoute]) });

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
