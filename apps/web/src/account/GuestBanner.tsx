import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';

import { useAuth } from '@watchline/client';
import { isGuest } from '@watchline/domain';
import { paths } from '../auth/guard';

export function GuestBanner() {
  const { t } = useTranslation();
  const { session } = useAuth();
  if (!isGuest(session)) return null;
  return (
    <aside className="border-b border-border bg-muted">
      <p className="mx-auto flex max-w-5xl flex-wrap gap-x-1 px-screenPadding py-1 text-sm text-muted-foreground">
        {t('guest.banner')}
        <Link to={paths.signUp} className="font-semibold text-link">
          {t('guest.signUp')}
        </Link>
      </p>
    </aside>
  );
}
