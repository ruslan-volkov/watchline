import { Outlet, useRouterState } from '@tanstack/react-router';

import { useAuth } from '@watchline/client';

import { AccountMenu } from '../account/AccountMenu';
import { GuestBanner } from '../account/GuestBanner';
import { Logo } from '../brand/Logo';
import { FeedbackCorner } from '../feedback/FeedbackCorner';
import { webFeedbackContext } from '../feedback/webFeedbackContext';
import { webBuild } from '../lib/webAnalytics';
import { SearchField } from '../search/SearchField';
import { useSearchKeyboard } from '../search/useSearchKeyboard';

export function SignedInLayout() {
  useSearchKeyboard();
  const { session } = useAuth();
  const route = useRouterState({ select: (state) => state.matches.at(-1)?.fullPath ?? null });
  return (
    <div className="min-h-dvh pb-20">
      <header className="sticky top-0 z-30 border-b border-border bg-background">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-screenPadding py-2">
          <div className="hidden shrink-0 sm:block">
            <Logo place="header" />
          </div>
          <SearchField />
          <AccountMenu />
        </div>
      </header>
      <GuestBanner />
      <Outlet />
      <FeedbackCorner
        session={session}
        context={webFeedbackContext({ build: webBuild, userAgent: navigator.userAgent, route })}
      />
    </div>
  );
}
