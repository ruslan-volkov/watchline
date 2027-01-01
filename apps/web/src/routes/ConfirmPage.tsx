import { Link } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { buttonVariants } from '#components/ui/button';
import { signInFromLink } from '@watchline/client';
import { announce } from '../announce/announcements';
import { paths } from '../auth/guard';
import { client } from '../lib/supabase';
import { PageTitle, StandaloneCard, StandalonePage } from '../standalone/StandalonePage';

export function ConfirmPage() {
  const { t } = useTranslation();
  const [failed, setFailed] = useState(false);
  const signingIn = t('confirm.signingIn');

  useEffect(() => {
    let active = true;
    signInFromLink(client, window.location.href).catch(() => {
      if (active) setFailed(true);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!failed) announce(signingIn);
  }, [failed, signingIn]);

  if (!failed) {
    return (
      <StandalonePage>
        <p className="text-center font-heading font-bold text-lg text-muted-foreground">
          {signingIn}
        </p>
      </StandalonePage>
    );
  }
  return (
    <StandalonePage>
      <StandaloneCard>
        <div role="alert" className="flex flex-col items-start gap-3">
          <PageTitle>{t('confirm.failedTitle')}</PageTitle>
          <p className="text-muted-foreground">{t('confirm.failedBody')}</p>
          <Link
            to={paths.signIn}
            replace
            className={buttonVariants({ size: 'lg', className: 'mt-2' })}
          >
            {t('confirm.signIn')}
          </Link>
        </div>
      </StandaloneCard>
    </StandalonePage>
  );
}
