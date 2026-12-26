import { Outlet } from '@tanstack/react-router';

import { AboutFooter } from '../about/AboutFooter';
import { AccountMenu } from '../account/AccountMenu';
import { GuestBanner } from '../account/GuestBanner';
import { Logo } from '../brand/Logo';
import { SearchField } from '../search/SearchField';
import { useSearchKeyboard } from '../search/useSearchKeyboard';

export function SignedInLayout() {
  useSearchKeyboard();
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-border bg-bg">
        <div className="mx-auto flex max-w-5xl items-center gap-md px-screenPadding py-sm">
          <div className="hidden shrink-0 sm:block">
            <Logo place="header" />
          </div>
          <SearchField />
          <AccountMenu />
        </div>
      </header>
      <GuestBanner />
      <Outlet />
      <AboutFooter />
    </div>
  );
}
