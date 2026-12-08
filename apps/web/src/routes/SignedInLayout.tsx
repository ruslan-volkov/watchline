import { Outlet } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';

import { AccountMenu } from '../account/AccountMenu';

/** The signed-in pages: a top bar with the search field's place and the account menu. */
export function SignedInLayout() {
  const { t } = useTranslation();
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-border bg-bg">
        <div className="mx-auto flex max-w-5xl items-center gap-md px-screenPadding py-sm">
          <span className="shrink-0 font-extrabold tracking-wide text-accentInk">
            {t('common.brand')}
          </span>
          {/* The Media Search ticket puts the search field here. */}
          <div className="min-w-0 flex-1" />
          <AccountMenu />
        </div>
      </header>
      <Outlet />
    </div>
  );
}
