import { Link, Outlet, useRouterState } from '@tanstack/react-router';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';

import { useAuth } from '@watchline/client';

import { AccountMenu } from '../account/AccountMenu';
import { GuestBanner } from '../account/GuestBanner';
import { paths } from '../auth/guard';
import { FeedbackButton } from '../feedback/FeedbackButton';
import { webFeedbackContext } from '../feedback/webFeedbackContext';
import { webBuild } from '../lib/webAnalytics';
import { PrivacyLink } from '../privacy/PrivacyLink';
import { SearchField } from '../search/SearchField';
import { useSearchKeyboard } from '../search/useSearchKeyboard';
import { PageLinks } from './PageLinks';
import { useHeaderAway } from './useHeaderAway';
import { PAGE_WIDTH } from './pageWidth';

function Brand() {
  const { t } = useTranslation();
  return (
    <Link
      to={paths.home}
      aria-label={t('nav.brandHome')}
      className="mr-2 flex shrink-0 items-center rounded-full px-1 py-1.5 max-[1039px]:mr-0 max-[1039px]:p-0.5"
    >
      <img
        src="/logo-on-dark-transparent-small.svg"
        width={154}
        height={24}
        alt=""
        className="h-7 w-auto max-w-none max-[1039px]:hidden"
      />
      <img
        src="/symbol-eight.svg"
        width={48}
        height={33}
        alt=""
        className="hidden w-12 max-[1039px]:block max-[599px]:w-10"
      />
    </Link>
  );
}

export function MainLayout() {
  useSearchKeyboard();
  const header = useRef<HTMLElement>(null);
  useHeaderAway(header, useRouterState({ select: (state) => state.location.pathname }));
  const { session } = useAuth();
  const route = useRouterState({ select: (state) => state.matches.at(-1)?.fullPath ?? null });
  return (
    <div data-main-layout className="flex min-h-dvh flex-col">
      <header
        ref={header}
        className="pointer-events-none sticky top-0 z-30 px-(--page-pad) pt-3 transition-transform duration-200 motion-reduce:transition-none max-[899px]:data-away:-translate-y-[150%]"
      >
        <div className="night pointer-events-auto mx-auto flex h-16 max-w-[1180px] items-center gap-1.5 rounded-full bg-background pr-[11px] pl-[22px] text-foreground shadow-[0_14px_30px_-10px_rgb(26_11_32/0.55)] max-[1039px]:pl-3.5 max-[899px]:h-[58px] max-[899px]:pr-2 max-[899px]:pl-3 dark:shadow-[0_0_0_1px_var(--color-border),0_14px_30px_-10px_rgb(0_0_0/0.7)]">
          <Brand />
          <PageLinks place="top" />
          <SearchField />
          <FeedbackButton
            session={session}
            context={webFeedbackContext({
              build: webBuild,
              userAgent: navigator.userAgent,
              route,
            })}
          />
          <AccountMenu />
        </div>
      </header>
      <GuestBanner />
      <div className={`${PAGE_WIDTH} flex flex-1 flex-col`}>
        <Outlet />
      </div>
      <footer className={`${PAGE_WIDTH} pt-2 pb-9 text-sm font-semibold max-[899px]:pb-24`}>
        <PrivacyLink />
      </footer>
      <PageLinks place="bottom" />
    </div>
  );
}
