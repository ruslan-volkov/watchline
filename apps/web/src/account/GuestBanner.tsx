import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';

import { useAuth } from '@watchline/client';
import { isGuest } from '@watchline/domain';
import { paths } from '../auth/guard';
import { PAGE_WIDTH } from '../navigation/pageWidth';

export function GuestBanner() {
  const { t } = useTranslation();
  const { session } = useAuth();
  if (!isGuest(session)) return null;
  return (
    <aside className={`${PAGE_WIDTH} pt-3`}>
      <p className="flex flex-wrap gap-x-1 rounded-3xl bg-muted px-5 py-2 text-sm text-muted-foreground">
        {t('guest.banner')}
        <Link to={paths.signUp} className="font-semibold text-link">
          {t('guest.signUp')}
        </Link>
      </p>
    </aside>
  );
}
