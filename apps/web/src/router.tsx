import { createRootRoute, createRoute, createRouter, useRouter } from '@tanstack/react-router';
import { useEffect, useState } from 'react';

import { CONFIRM_PATH, MEDIA_PATH, pagePaths, paths, PRIVACY_PATH } from './auth/guard';
import { reportRenderErrors } from './lib/renderErrors';
import { screenEvent } from './lib/screenEvent';
import { analytics, followRoute, webBuild } from './lib/webAnalytics';
import { policyLanguage } from './privacy/policyLanguage';
import { MainLayout } from './navigation/MainLayout';
import { PrivacyPage } from './privacy/PrivacyPage';
import { AccountSetupPage } from './routes/AccountSetupPage';
import { ComingPage } from './routes/ComingPage';
import { ConfirmPage } from './routes/ConfirmPage';
import { HomePage } from './home/HomePage';
import { homeParams, homeSearch } from './home/homeParams';
import { LibraryPage } from './library/LibraryPage';
import { libraryChoice, libraryParams, librarySearch } from './library/libraryParams';
import { MediaPage } from './routes/MediaPage';
import { NotFoundPage } from './routes/NotFoundPage';
import { Root } from './routes/Root';
import { SearchPage } from './routes/SearchPage';
import { SignInPage } from './routes/SignInPage';
import { SignUpPage } from './routes/SignUpPage';
import { readSearch, SEARCH_PATH, searchParams, writeSearch } from './search/searchParams';

const rootRoute = createRootRoute({
  component: Root,
  ...reportRenderErrors((error) => analytics.reportError(error), webBuild),
});

const signInRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: paths.signIn,
  component: SignInPage,
});

const signUpRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: paths.signUp,
  component: SignUpPage,
});

const confirmRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: CONFIRM_PATH,
  component: ConfirmPage,
});

const privacyRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: PRIVACY_PATH,
  validateSearch: policyLanguage,
  component: function Privacy() {
    return <PrivacyPage forced={privacyRoute.useSearch().lang} />;
  },
});

const accountSetupRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: paths.accountSetup,
  component: AccountSetupPage,
});

const mainRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: 'main',
  component: MainLayout,
});

function useVisits() {
  const { subscribe } = useRouter();
  const [visits, setVisits] = useState(0);
  useEffect(() => subscribe('onBeforeNavigate', () => setVisits((n) => n + 1)), [subscribe]);
  return visits;
}

const homeRoute = createRoute({
  getParentRoute: () => mainRoute,
  path: paths.home,
  validateSearch: homeParams,
  component: function Home() {
    const navigate = homeRoute.useNavigate();
    const visit = useVisits();
    return (
      <HomePage
        visit={visit}
        view={homeRoute.useSearch().view ?? 'list'}
        onView={(view) => void navigate({ search: homeSearch(view) })}
      />
    );
  },
});

const searchRoute = createRoute({
  getParentRoute: () => mainRoute,
  path: SEARCH_PATH,
  validateSearch: searchParams,
  component: SearchPage,
});

const mediaRoute = createRoute({
  getParentRoute: () => mainRoute,
  path: MEDIA_PATH,
  component: MediaPage,
});

const libraryRoute = createRoute({
  getParentRoute: () => mainRoute,
  path: pagePaths.library,
  validateSearch: libraryParams,
  component: function Library() {
    const navigate = libraryRoute.useNavigate();
    return (
      <LibraryPage
        choice={libraryChoice(libraryRoute.useSearch())}
        onChoice={(choice) => void navigate({ search: librarySearch(choice) })}
      />
    );
  },
});

const friendsRoute = createRoute({
  getParentRoute: () => mainRoute,
  path: pagePaths.friends,
  component: () => <ComingPage page="friends" />,
});

const recommendationsRoute = createRoute({
  getParentRoute: () => mainRoute,
  path: pagePaths.recommendations,
  component: () => <ComingPage page="recommendations" />,
});

const notFoundRoute = createRoute({
  getParentRoute: () => mainRoute,
  path: '$',
  component: NotFoundPage,
});

export const router = createRouter({
  routeTree: rootRoute.addChildren([
    signInRoute,
    signUpRoute,
    confirmRoute,
    privacyRoute,
    accountSetupRoute,
    mainRoute.addChildren([
      homeRoute,
      searchRoute,
      mediaRoute,
      libraryRoute,
      friendsRoute,
      recommendationsRoute,
      notFoundRoute,
    ]),
  ]),
  parseSearch: readSearch,
  stringifySearch: writeSearch,
});

router.subscribe('onResolved', ({ pathChanged }) => {
  const page = router.state.matches.at(-1);
  followRoute(page?.fullPath ?? null);
  if (page && pathChanged) {
    analytics.screen(screenEvent({ template: page.fullPath, params: page.params }));
  }
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
