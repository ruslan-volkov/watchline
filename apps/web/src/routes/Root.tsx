import { Outlet, useNavigate, useRouterState } from '@tanstack/react-router';
import { useEffect } from 'react';

import { useAuth } from '@watchline/client';
import { whereTo } from '@watchline/domain';
import { usePagePreferences } from '../account/usePagePreferences';
import { areaOf, redirectFor } from '../auth/guard';
import { AnalyticsQuestion } from '../lib/AnalyticsField';
import { Toaster } from '../toast/Toaster';
import { LoadingPage } from './LoadingPage';
import { ProfileUnavailablePage } from './ProfileUnavailablePage';

export function Root() {
  usePagePreferences();
  const { session, profile, profileError, initializing } = useAuth();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const navigate = useNavigate();
  const destination = whereTo({
    session,
    profile,
    profileError,
    initializing,
    area: areaOf(pathname),
  });
  const redirect = redirectFor(destination);

  useEffect(() => {
    if (redirect) void navigate({ to: redirect, replace: true });
  }, [redirect, navigate]);

  return (
    <>
      {destination === 'stay' ? (
        <Outlet />
      ) : destination === 'error' ? (
        <ProfileUnavailablePage />
      ) : (
        <LoadingPage />
      )}
      <AnalyticsQuestion />
      <Toaster />
    </>
  );
}
