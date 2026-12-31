import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '#components/ui/button';
import { useAuth } from '@watchline/client';
import { PageTitle, StandaloneCard, StandalonePage } from '../standalone/StandalonePage';

export function ProfileUnavailablePage() {
  const { t } = useTranslation();
  const { retryProfile } = useAuth();
  const [retrying, setRetrying] = useState(false);
  const retry = () => {
    setRetrying(true);
    void retryProfile().finally(() => setRetrying(false));
  };
  return (
    <StandalonePage>
      <StandaloneCard>
        <div role="alert" className="flex flex-col items-start gap-3">
          <PageTitle>{t('profileUnavailable.title')}</PageTitle>
          <p className="text-muted-foreground">{t('profileUnavailable.body')}</p>
          <Button
            variant="outline"
            onClick={retry}
            disabled={retrying}
            aria-busy={retrying}
            className="mt-2"
          >
            {t('profileUnavailable.retry')}
          </Button>
        </div>
      </StandaloneCard>
    </StandalonePage>
  );
}
