import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { announce } from '../announce/announcements';
import { StandalonePage } from '../standalone/StandalonePage';

export function LoadingPage() {
  const { t } = useTranslation();
  const loading = t('common.loading');
  useEffect(() => announce(loading), [loading]);
  return (
    <StandalonePage>
      <p className="text-center font-heading font-bold text-lg text-muted-foreground">{loading}</p>
    </StandalonePage>
  );
}
