import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';

import { useAuth } from '@watchline/client';
import { isGuest } from '@watchline/domain';
import { paths } from '../auth/guard';

/**
 * The discreet invitation a Guest sees once their first Track has made them one: create an
 * account to keep their list. Their trial lives in this browser only (ADR 0007).
 */
export function GuestBanner() {
  const { t } = useTranslation();
  const { session } = useAuth();
  if (!isGuest(session)) return null;
  return (
    <aside className="border-b border-border bg-surfaceAlt">
      <p className="mx-auto flex max-w-5xl flex-wrap gap-x-xs px-screenPadding py-xs text-sm text-textSecondary">
        {t('guest.banner')}
        <Link to={paths.signUp} className="font-semibold text-accentInk">
          {t('guest.signUp')}
        </Link>
      </p>
    </aside>
  );
}
