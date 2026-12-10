import { Outlet } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';

import { AccountMenu } from '../account/AccountMenu';
import { GuestBanner } from '../account/GuestBanner';
import { SearchField } from '../search/SearchField';
import { useSearchKeyboard } from '../search/useSearchKeyboard';

/** The app's pages, open to anyone (ADR 0007): a top bar with the Media Search field and
 *  the account menu, and under it, for a Guest, the invitation to create an account. `/`
 *  focuses the field from anywhere, and the arrow keys move from it through the results. */
export function SignedInLayout() {
  const { t } = useTranslation();
  useSearchKeyboard();
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-border bg-bg">
        <div className="mx-auto flex max-w-5xl items-center gap-md px-screenPadding py-sm">
          <span className="hidden shrink-0 font-extrabold tracking-wide text-accentInk sm:inline">
            {t('common.brand')}
          </span>
          <SearchField />
          <AccountMenu />
        </div>
      </header>
      <GuestBanner />
      <Outlet />
    </div>
  );
}
